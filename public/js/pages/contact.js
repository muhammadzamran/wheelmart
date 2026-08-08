/**
 * WheelMart — Contact page behavior.
 * Inquiry form with client-side validation, character counter and toast
 * feedback. Submits to POST /api/contact.
 */

(function () {
  'use strict';

  /**
   * Prefills the subject from ?subject= (used by the "Feature Your Vehicle"
   * call to action) and shows the matching explanatory note.
   */
  function applySubjectFromQuery() {
    const subject = WM.utils.getQueryParam('subject');
    if (!subject) return;

    const field = document.getElementById('contactSubject');
    if (field) field.value = subject;

    // The note is specific to the featuring flow, not to every prefilled
    // subject, so it is only revealed for that one.
    if (subject.toLowerCase() === 'feature my vehicle') {
      const notice = document.getElementById('contactNotice');
      if (notice) notice.hidden = false;
    }
  }

  function init() {
    applySubjectFromQuery();

    // Email addresses are plain `mailto:` links now, so the browser opens
    // the user's default mail app without any JavaScript involvement.

    const form = document.getElementById('contactForm');
    if (!form) return;

    const submitButton = form.querySelector('button[type="submit"]');

    WM.validation.bindForm(
      form,
      {
        name: [
          { rule: 'required' },
          { rule: 'minLength', param: 2 },
          { rule: 'maxLength', param: 80 }
        ],
        email: [{ rule: 'required' }, { rule: 'email' }],
        phone: [{ rule: 'required' }, { rule: 'phone' }],
        subject: [
          { rule: 'required' },
          { rule: 'minLength', param: 3 },
          { rule: 'maxLength', param: 120 }
        ],
        message: [
          { rule: 'required' },
          { rule: 'minLength', param: 10, message: 'Please write at least 10 characters so we can help you properly.' },
          { rule: 'maxLength', param: 500 }
        ]
      },
      async (values) => {
        WM.ui.setButtonLoading(submitButton, true);

        try {
          await WM.api.post('/api/contact', values);
          WM.ui.toast('Thank you! Your message has been sent.', 'success');
          form.reset();
          WM.ui.initCharCounters(form);
        } catch (error) {
          WM.ui.toast(error.message || 'Your message could not be sent. Please try again.', 'danger');
        } finally {
          WM.ui.setButtonLoading(submitButton, false);
        }
      }
    );
  }

  document.addEventListener('DOMContentLoaded', init);
})();
