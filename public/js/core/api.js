/**
 * WheelMart — API client.
 * Every network call goes through WM.api so error handling, credentials and
 * the API base URL are handled in exactly one place.
 */

window.WM = window.WM || {};

WM.api = (function () {
  'use strict';

  /** Typed API error carrying the HTTP status and server message. */
  class ApiError extends Error {
    constructor(status, message) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
    }
  }

  /**
   * Core request function.
   * @param {string} path - endpoint path, e.g. "/api/vehicles"
   * @param {RequestInit} [options]
   * @returns {Promise<any>} parsed JSON body
   */
  async function request(path, options = {}) {
    const opts = { ...options, credentials: 'include', headers: { ...(options.headers || {}) } };

    // Plain objects are sent as JSON; FormData (image uploads) is passed through.
    if (opts.body !== undefined && !(opts.body instanceof FormData)) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }

    let response;
    try {
      response = await fetch(WM.config.API_BASE + path, opts);
    } catch (networkError) {
      throw new ApiError(0, 'Cannot reach the server. Please try again.');
    }

    let data = null;
    try {
      data = await response.json();
    } catch (parseError) {
      /* non-JSON response body — handled below via status */
    }

    if (!response.ok) {
      const message = (data && data.message) || `Request failed (${response.status}).`;
      throw new ApiError(response.status, message);
    }

    return data;
  }

  return {
    ApiError,
    request,
    get: (path) => request(path, { method: 'GET' }),
    post: (path, body) => request(path, { method: 'POST', body }),
    put: (path, body) => request(path, { method: 'PUT', body }),
    patch: (path, body) => request(path, { method: 'PATCH', body }),
    del: (path) => request(path, { method: 'DELETE' })
  };
})();
