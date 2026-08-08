'use strict';

/**
 * Admin routes — everything behind requireAuth; user management
 * additionally behind requireSuperAdmin. Validation mirrors the
 * admin form client-side rules.
 */

const { Router } = require('express');
const { validate } = require('../middleware/validate.middleware');
const { requireAuth, requireSuperAdmin } = require('../middleware/auth.middleware');

const statsController = require('../controllers/stats.controller');
const adminController = require('../controllers/admin.controller');
const messagesController = require('../controllers/messages.controller');
const usersController = require('../controllers/users.controller');
const enquiriesController = require('../controllers/enquiries.controller');
const testimonialsController = require('../controllers/testimonials.controller');
const teamController = require('../controllers/team.controller');
const categoriesAdminController = require('../controllers/categories.admin.controller');
const rolesController = require('../controllers/roles.controller');
const { uploadVehicleImages, uploadTeamPhoto } = require('../middleware/upload.middleware');

const router = Router();

router.use(requireAuth); // every admin route requires a session

/* ── Dashboard ──────────────────────────────────────────────── */
router.get('/stats', statsController.stats);

/* ── Vehicle CRUD ───────────────────────────────────────────── */

const FUEL_OPTIONS = ['Petrol', 'Diesel', 'Hybrid', 'Electric', 'CNG', 'N/A'];
const TRANSMISSION_OPTIONS = ['Automatic', 'Manual', 'N/A'];
const YEAR_RANGE = [1950, 2027];
const PRICE_RANGE = [1, 1000000000];

const vehicleSchema = {
  title: [{ rule: 'required' }, { rule: 'minLength', param: 3 }, { rule: 'maxLength', param: 120 }],
  brand: [{ rule: 'required' }, { rule: 'minLength', param: 2 }, { rule: 'maxLength', param: 60 }],
  model: [{ rule: 'required' }, { rule: 'minLength', param: 2 }, { rule: 'maxLength', param: 60 }],
  year: [
    { rule: 'required', message: 'Please enter the model year.' },
    { rule: 'number' },
    { rule: 'range', param: YEAR_RANGE, message: `Year must be between ${YEAR_RANGE[0]} and ${YEAR_RANGE[1]}.` }
  ],
  price: [
    { rule: 'required', message: 'Please enter the price in PKR.' },
    { rule: 'number', message: 'Price must be a whole number (PKR).' },
    { rule: 'range', param: PRICE_RANGE, message: 'Please enter a realistic price.' }
  ],
  fuel: [{ rule: 'required' }, { rule: 'inList', param: FUEL_OPTIONS }],
  transmission: [{ rule: 'required' }, { rule: 'inList', param: TRANSMISSION_OPTIONS }],
  mileage: [{ rule: 'number', message: 'Mileage must be a whole number.' }],
  description: [{ rule: 'maxLength', param: 1000 }],
  status: [{ rule: 'required' }, { rule: 'inList', param: ['active', 'sold'] }],

  // ── Extended specifications (all optional) ──────────────────
  // Blank values are allowed, so these rules only constrain length/format
  // when the admin actually fills the field in.
  engine: [{ rule: 'maxLength', param: 80 }],
  registration_city: [{ rule: 'maxLength', param: 60 }],
  city_location: [{ rule: 'maxLength', param: 60 }],
  color: [{ rule: 'maxLength', param: 40 }],
  body_type: [{ rule: 'maxLength', param: 40 }],
  about_vehicle: [{ rule: 'maxLength', param: 5000 }],
  country: [{ rule: 'maxLength', param: 80 }],
  city: [{ rule: 'maxLength', param: 80 }],
  registered_in: [{ rule: 'maxLength', param: 80 }],
  features: [{ rule: 'maxLength', param: 2000 }]
};

router.get('/vehicles', adminController.list);
router.get('/vehicles/:id', adminController.detail);
router.post('/vehicles', validate(vehicleSchema), adminController.create);
router.put('/vehicles/:id', validate(vehicleSchema), adminController.update);
router.delete('/vehicles/:id', adminController.remove);

/* ── Vehicle gallery images ─────────────────────────────────── */
// Multipart uploads: multer parses the body, so `validate` does not apply.
router.post('/vehicles/:id/images', uploadVehicleImages, adminController.uploadImages);
router.patch('/vehicles/:id/images/order', adminController.reorderImages);
router.delete('/vehicles/images/:imageId', adminController.removeImage);

/* ── Vehicle enquiries inbox ────────────────────────────────── */
router.get('/enquiries', enquiriesController.list);
router.put('/enquiries/replies/:replyId', enquiriesController.updateReply);
router.delete('/enquiries/replies/:replyId', enquiriesController.removeReply);
router.get('/enquiries/:id', enquiriesController.detail);
router.patch('/enquiries/:id/status', enquiriesController.updateStatus);
router.patch('/enquiries/:id/star', enquiriesController.toggleStar);
router.post('/enquiries/:id/replies', enquiriesController.addReply);
router.delete('/enquiries/:id', enquiriesController.remove);

/* ── Messages inbox ─────────────────────────────────────────── */
router.get('/messages', messagesController.list);
// Static/reply paths are declared before ':id' so "replies" is never
// interpreted as a message id.
router.put('/messages/replies/:replyId', messagesController.updateReply);
router.delete('/messages/replies/:replyId', messagesController.removeReply);
router.get('/messages/:id', messagesController.detail);
router.patch('/messages/:id/read', messagesController.markRead);
router.patch('/messages/:id/status', messagesController.updateStatus);
router.patch('/messages/:id/star', messagesController.toggleStar);
router.post('/messages/:id/replies', messagesController.addReply);
router.delete('/messages/:id', messagesController.remove);

/* ── SMTP connection test (super_admin only) ─────────────────
   Reports success/failure only — never returns any credential. */
router.post('/smtp/test', requireSuperAdmin, messagesController.testSmtp);

/* ── Testimonials CRUD ──────────────────────────────────────── */

const testimonialSchema = {
  author_name: [
    { rule: 'required' },
    { rule: 'minLength', param: 2 },
    { rule: 'maxLength', param: 80 }
  ],
  author_role: [{ rule: 'maxLength', param: 60 }],
  quote: [
    { rule: 'required' },
    { rule: 'minLength', param: 10, message: 'The quote should be at least 10 characters.' },
    { rule: 'maxLength', param: 500 }
  ],
  rating: [{ rule: 'required' }, { rule: 'range', param: [1, 5] }]
};

router.get('/testimonials', testimonialsController.list);
// Static path registered before ':id' so "order" is never read as an id.
router.patch('/testimonials/order', testimonialsController.reorder);
router.get('/testimonials/:id', testimonialsController.detail);
router.post('/testimonials', validate(testimonialSchema), testimonialsController.create);
router.put('/testimonials/:id', validate(testimonialSchema), testimonialsController.update);
router.delete('/testimonials/:id', testimonialsController.remove);

/* ── Categories CRUD ────────────────────────────────────────── */

const categorySchema = {
  name: [
    { rule: 'required' },
    { rule: 'minLength', param: 2 },
    { rule: 'maxLength', param: 60 }
  ],
  description: [{ rule: 'maxLength', param: 255 }],
  sort_order: [{ rule: 'number', message: 'Display order must be a whole number.' }]
};

router.get('/categories', categoriesAdminController.list);
router.get('/categories/:id', categoriesAdminController.detail);
router.post('/categories', validate(categorySchema), categoriesAdminController.create);
router.put('/categories/:id', validate(categorySchema), categoriesAdminController.update);
router.patch('/categories/:id/status', categoriesAdminController.toggleStatus);
router.delete('/categories/:id', categoriesAdminController.remove);

/* ── Team members CRUD ──────────────────────────────────────── */

const teamSchema = {
  name: [
    { rule: 'required' },
    { rule: 'minLength', param: 2 },
    { rule: 'maxLength', param: 80 }
  ],
  position: [
    { rule: 'required' },
    { rule: 'minLength', param: 2 },
    { rule: 'maxLength', param: 80 }
  ],
  bio: [{ rule: 'maxLength', param: 600 }],
  // Optional contact fields: validated only when actually filled in.
  email: [{ rule: 'email' }],
  phone: [{ rule: 'phone' }],
  linkedin_url: [{ rule: 'url' }],
  github_url: [{ rule: 'url' }]
};

router.get('/team', teamController.list);
// Static path before ':id' so "order" is never read as an id.
router.patch('/team/order', teamController.reorder);
router.get('/team/:id', teamController.detail);
router.post('/team', validate(teamSchema), teamController.create);
router.put('/team/:id', validate(teamSchema), teamController.update);
router.delete('/team/:id', teamController.remove);
// Multipart: multer parses the body, so `validate` does not apply here.
router.post('/team/:id/photo', uploadTeamPhoto, teamController.uploadPhoto);
router.delete('/team/:id/photo', teamController.removePhoto);

/* ── Roles (super_admin only) ────────────────────────────────
   Roles are labels only — no permission data is attached. */

const roleSchema = {
  name: [
    { rule: 'required' },
    { rule: 'minLength', param: 2 },
    { rule: 'maxLength', param: 60 }
  ],
  description: [{ rule: 'maxLength', param: 255 }]
};

router.get('/roles', requireSuperAdmin, rolesController.list);
// Static path before ':id' so "active" is never read as an id.
router.get('/roles/active', requireSuperAdmin, rolesController.listActive);
router.post('/roles', requireSuperAdmin, validate(roleSchema), rolesController.create);
router.put('/roles/:id', requireSuperAdmin, validate(roleSchema), rolesController.update);
router.patch('/roles/:id/status', requireSuperAdmin, rolesController.toggleStatus);
router.delete('/roles/:id', requireSuperAdmin, rolesController.remove);

/* ── Admin user management (super_admin only) ───────────────── */

const userSchema = {
  full_name: [
    { rule: 'required' },
    { rule: 'minLength', param: 2 },
    { rule: 'maxLength', param: 80 }
  ],
  username: [{ rule: 'required' }, { rule: 'username' }],
  email: [{ rule: 'email' }],
  phone: [{ rule: 'phone' }]
};

router.get('/users', requireSuperAdmin, usersController.list);
router.get('/users/:id', requireSuperAdmin, usersController.detail);
router.post('/users', requireSuperAdmin, validate(userSchema), usersController.create);
router.put('/users/:id', requireSuperAdmin, validate(userSchema), usersController.update);
router.patch('/users/:id/status', requireSuperAdmin, usersController.toggleStatus);
// Multipart: multer parses the body, so `validate` does not apply.
router.post('/users/:id/photo', requireSuperAdmin, uploadTeamPhoto, usersController.uploadPhoto);
router.delete('/users/:id/photo', requireSuperAdmin, usersController.removePhoto);
router.delete('/users/:id', requireSuperAdmin, usersController.remove);

module.exports = router;
