'use strict';

/**
 * Image uploads (multer) for vehicle galleries and team/admin photos.
 *
 * TWO STORAGE BACKENDS, ONE INTERFACE
 * -----------------------------------
 * Local development writes to disk under uploads/, exactly as it always has.
 * Production (serverless) writes to Vercel Blob, because a serverless
 * filesystem is read-only and does not persist between invocations.
 *
 * Which backend is used depends solely on whether a Blob token is present
 * (env.blob.enabled). No code outside this file needs to know: the exported
 * helpers keep the same names and signatures, so every controller and route
 * is unchanged.
 *
 * SECURITY (identical in both modes):
 *  - Extension AND mimetype must both be in the allowlist. Checking only the
 *    mimetype is unsafe because the client controls that header.
 *  - Filenames are randomly generated, never derived from user input, so a
 *    crafted name cannot traverse directories or overwrite existing files.
 *  - Per-file size and per-request file-count limits are enforced by multer.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const ApiError = require('../utils/apiError');
const env = require('../config/env');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'vehicles');
const TEAM_UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'team');

/** Unchanged limits — preserved exactly as before. */
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB per image
const MAX_FILES = 10; // per request

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIMETYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Only create local directories when disk storage is actually in use.
 * Calling mkdirSync at module load on a read-only serverless filesystem
 * throws during cold start and takes down the whole application.
 */
if (!env.blob.enabled) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.mkdirSync(TEAM_UPLOAD_DIR, { recursive: true });
}

/** Random, collision-proof filename that preserves the original extension. */
function safeFilename(prefix, originalName) {
  const extension = path.extname(originalName).toLowerCase();
  const random = crypto.randomBytes(12).toString('hex');
  return `${prefix}-${Date.now()}-${random}${extension}`;
}

function fileFilter(req, file, cb) {
  const extension = path.extname(file.originalname).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(extension) || !ALLOWED_MIMETYPES.has(file.mimetype)) {
    return cb(new ApiError(400, 'Only JPG, PNG and WEBP images are allowed.'));
  }
  return cb(null, true);
}

/* ── Storage engines ──────────────────────────────────────────
   Blob mode buffers in memory and uploads after multer has parsed and
   validated the request; disk mode is the original behaviour. */

function diskStorageFor(directory, prefix) {
  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, directory),
    filename: (req, file, cb) => cb(null, safeFilename(prefix, file.originalname))
  });
}

function storageFor(directory, prefix) {
  return env.blob.enabled ? multer.memoryStorage() : diskStorageFor(directory, prefix);
}

const vehicleUploader = multer({
  storage: storageFor(UPLOAD_DIR, 'vehicle'),
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE, files: MAX_FILES }
});

const teamUploader = multer({
  storage: storageFor(TEAM_UPLOAD_DIR, 'team'),
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE, files: 1 }
});

/* ── Blob helpers ─────────────────────────────────────────────
   @vercel/blob is required lazily so local development never loads it. */

/**
 * Uploads one buffered file to Blob and records the resulting public URL on
 * `file.filename`, which is what the controllers already read.
 */
async function putToBlob(file, folder, prefix) {
  const { put } = require('@vercel/blob');

  const key = `${folder}/${safeFilename(prefix, file.originalname)}`;
  const result = await put(key, file.buffer, {
    access: 'public',
    contentType: file.mimetype,
    token: env.blob.token
  });

  // Controllers call publicPathFor(file.filename); an absolute URL is
  // returned unchanged by that helper, so nothing downstream changes.
  file.filename = result.url;
  return result.url;
}

/**
 * Uploads buffered files sequentially rather than all at once.
 *
 * Serverless functions have a short execution limit, and ten concurrent
 * 5 MB uploads can exceed it. Sequential uploads keep memory and outbound
 * bandwidth predictable while leaving the admin UI and the 10-file limit
 * exactly as they are.
 */
async function uploadBuffered(files, folder, prefix) {
  for (const file of files) {
    // eslint-disable-next-line no-await-in-loop -- intentional: see above
    await putToBlob(file, folder, prefix);
  }
}

/** Translates multer's own errors into the project's ApiError shape. */
function toApiError(error) {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return new ApiError(400, 'Each image must be 5 MB or smaller.');
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return new ApiError(400, `You can upload at most ${MAX_FILES} images at a time.`);
    }
    return new ApiError(400, 'Image upload failed. Please try again.');
  }
  return error;
}

/* ── Middleware ───────────────────────────────────────────────── */

/** Multiple vehicle images (field name: "images"). */
function uploadVehicleImages(req, res, next) {
  vehicleUploader.array('images', MAX_FILES)(req, res, (error) => {
    if (error) return next(toApiError(error));
    if (!env.blob.enabled || !req.files || !req.files.length) return next();

    uploadBuffered(req.files, 'vehicles', 'vehicle')
      .then(() => next())
      .catch(() => next(new ApiError(502, 'The images could not be stored. Please try again.')));
  });
}

/** A single team member or admin photo (field name: "photo"). */
function uploadTeamPhoto(req, res, next) {
  teamUploader.single('photo')(req, res, (error) => {
    if (error) {
      const apiError = toApiError(error);
      if (apiError.status === 400 && apiError.message.startsWith('Each image')) {
        return next(new ApiError(400, 'The photo must be 5 MB or smaller.'));
      }
      return next(apiError);
    }
    if (!env.blob.enabled || !req.file) return next();

    putToBlob(req.file, 'team', 'team')
      .then(() => next())
      .catch(() => next(new ApiError(502, 'The photo could not be stored. Please try again.')));
  });
}

/* ── Path helpers ─────────────────────────────────────────────
   In Blob mode `filename` is already an absolute URL and is returned as-is,
   so the value stored in the database is a complete, servable link. */

/** Public path/URL for a stored vehicle image. */
function publicPathFor(filename) {
  if (/^https?:\/\//i.test(filename)) return filename;
  return `/uploads/vehicles/${filename}`;
}

/** Public path/URL for a stored team/admin photo. */
function teamPublicPathFor(filename) {
  if (/^https?:\/\//i.test(filename)) return filename;
  return `/uploads/team/${filename}`;
}

/**
 * Deletes a previously stored file.
 * Handles both backends so old local paths still clean up correctly even
 * after a switch to Blob. Missing files are ignored.
 */
function deleteStored(publicPath, localDir, localPrefix) {
  if (!publicPath) return;

  if (/^https?:\/\//i.test(publicPath)) {
    const { del } = require('@vercel/blob');
    del(publicPath, { token: env.blob.token }).catch(() => {
      /* Already gone, or Blob unavailable — never fail the request for this. */
    });
    return;
  }

  if (!publicPath.startsWith(localPrefix)) return;

  fs.promises.unlink(path.join(localDir, path.basename(publicPath))).catch(() => {
    /* File already gone — nothing to clean up. */
  });
}

function deleteStoredFile(publicPath) {
  deleteStored(publicPath, UPLOAD_DIR, '/uploads/vehicles/');
}

function deleteTeamFile(publicPath) {
  deleteStored(publicPath, TEAM_UPLOAD_DIR, '/uploads/team/');
}

module.exports = {
  uploadVehicleImages,
  publicPathFor,
  deleteStoredFile,
  uploadTeamPhoto,
  teamPublicPathFor,
  deleteTeamFile,
  UPLOAD_DIR,
  TEAM_UPLOAD_DIR,
  MAX_FILES
};
