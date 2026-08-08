'use strict';

/**
 * Vehicle image upload (multer).
 *
 * SECURITY:
 *  - Extension AND mimetype must both be in the allowlist. Checking only the
 *    mimetype is unsafe because the client controls that header.
 *  - Filenames are randomly generated, never derived from user input, so a
 *    crafted name cannot traverse directories or overwrite existing files.
 *  - Per-file size and per-request file-count limits are enforced by multer.
 *
 * Files land in uploads/vehicles/ which is served read-only as static content.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const ApiError = require('../utils/apiError');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'vehicles');
const TEAM_UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'team');
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB per image
const MAX_FILES = 10; // per request

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIMETYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// Ensure the destination exists at boot rather than failing on first upload.
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(TEAM_UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const random = crypto.randomBytes(12).toString('hex');
    cb(null, `vehicle-${Date.now()}-${random}${extension}`);
  }
});

function fileFilter(req, file, cb) {
  const extension = path.extname(file.originalname).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(extension) || !ALLOWED_MIMETYPES.has(file.mimetype)) {
    return cb(new ApiError(400, 'Only JPG, PNG and WEBP images are allowed.'));
  }
  return cb(null, true);
}

const uploader = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE, files: MAX_FILES }
});

/**
 * Middleware for multiple vehicle images, translating multer's own errors
 * into the project's ApiError shape so the client gets consistent JSON.
 */
function uploadVehicleImages(req, res, next) {
  uploader.array('images', MAX_FILES)(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'Each image must be 5 MB or smaller.'));
      }
      if (error.code === 'LIMIT_FILE_COUNT') {
        return next(new ApiError(400, `You can upload at most ${MAX_FILES} images at a time.`));
      }
      return next(new ApiError(400, 'Image upload failed. Please try again.'));
    }
    return next(error);
  });
}

/** Public URL path for a stored file (what gets saved in the database). */
function publicPathFor(filename) {
  return `/uploads/vehicles/${filename}`;
}

/** Deletes a stored image file; missing files are ignored. */
function deleteStoredFile(publicPath) {
  if (!publicPath || !publicPath.startsWith('/uploads/vehicles/')) return;

  const filename = path.basename(publicPath);
  const absolute = path.join(UPLOAD_DIR, filename);

  fs.promises.unlink(absolute).catch(() => {
    /* File already gone — nothing to clean up. */
  });
}

/* ── Team member photos ───────────────────────────────────────
   Same validation rules as vehicle images (allowlist + size limit +
   random filenames), but a single file into uploads/team/. */

const teamStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, TEAM_UPLOAD_DIR),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const random = crypto.randomBytes(12).toString('hex');
    cb(null, `team-${Date.now()}-${random}${extension}`);
  }
});

const teamUploader = multer({
  storage: teamStorage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE, files: 1 }
});

/** Middleware for a single team member photo (field name: "photo"). */
function uploadTeamPhoto(req, res, next) {
  teamUploader.single('photo')(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'The photo must be 5 MB or smaller.'));
      }
      return next(new ApiError(400, 'Photo upload failed. Please try again.'));
    }
    return next(error);
  });
}

/** Public URL path for a stored team photo. */
function teamPublicPathFor(filename) {
  return `/uploads/team/${filename}`;
}

/** Deletes a stored team photo; missing files are ignored. */
function deleteTeamFile(publicPath) {
  if (!publicPath || !publicPath.startsWith('/uploads/team/')) return;

  const filename = path.basename(publicPath);
  fs.promises.unlink(path.join(TEAM_UPLOAD_DIR, filename)).catch(() => {
    /* Already gone — nothing to clean up. */
  });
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
