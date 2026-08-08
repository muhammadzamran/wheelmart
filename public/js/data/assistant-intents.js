/**
 * WheelMart AI Assistant — intent definitions.
 *
 * This file is the ONLY place you need to edit to teach the assistant new
 * questions. Each intent is:
 *
 *   {
 *     id:       unique name
 *     keywords: [strings]  — matched against the visitor's message
 *     reply:    string | function(ctx) -> string   (optional)
 *     action:   function(ctx)                      (optional)
 *   }
 *
 * `ctx` gives intents access to helpers without importing anything:
 *   ctx.say(text)      — add an assistant message
 *   ctx.go(url)        — navigate to a page
 *   ctx.scrollTo(sel)  — smooth-scroll to an element on this page
 *   ctx.categoryUrl(slug) — vehicles page filtered by a category slug
 *
 * NOTE: this is a rules-based assistant. It is not connected to ChatGPT,
 * Gemini, or any external AI service — everything runs locally in the page.
 */

window.WM = window.WM || {};

WM.assistantIntents = (function () {
  'use strict';

  /** Shown when the visitor asks for opening times. */
  const WORKING_HOURS =
    'Our working hours are:\n\n'
    + '• Monday – Thursday: 12:00 PM – 10:00 PM\n'
    + '• Friday: Closed\n'
    + '• Saturday – Sunday: 12:00 PM – 10:00 PM';

  const INTENTS = [
    {
      id: 'browse_vehicles',
      keywords: ['browse vehicles', 'all vehicles', 'view vehicles', 'show vehicles',
        'see vehicles', 'inventory', 'stock', 'listings', 'cars for sale', 'browse'],
      reply: 'Opening our full vehicle collection for you…',
      action: (ctx) => ctx.go('vehicles.html')
    },
    {
      id: 'suvs',
      keywords: ['suv', 'suvs', '4x4', 'jeep'],
      reply: 'Here are our SUVs…',
      action: (ctx) => ctx.go(ctx.categoryUrl('suv'))
    },
    {
      id: 'sedans',
      keywords: ['sedan', 'sedans', 'saloon', 'corolla', 'civic'],
      reply: 'Showing our sedans…',
      action: (ctx) => ctx.go(ctx.categoryUrl('sedan'))
    },
    {
      id: 'hatchbacks',
      keywords: ['hatchback', 'hatchbacks', 'small car', 'mehran', 'alto'],
      reply: 'Showing our hatchbacks…',
      action: (ctx) => ctx.go(ctx.categoryUrl('hatchback'))
    },
    {
      id: 'pickups',
      keywords: ['pickup', 'pickups', 'truck', 'trucks', 'hilux', 'loader'],
      reply: 'Showing our pickup trucks…',
      action: (ctx) => ctx.go(ctx.categoryUrl('pickup'))
    },
    {
      id: 'bikes',
      keywords: ['bike', 'bikes', 'motorbike', 'motor bike', 'motorcycle', 'scooter'],
      reply: 'Showing our motor bikes…',
      action: (ctx) => ctx.go(ctx.categoryUrl('bikes'))
    },
    {
      id: 'bicycles',
      keywords: ['bicycle', 'bicycles', 'cycle', 'pedal'],
      reply: 'Showing our bicycles…',
      action: (ctx) => ctx.go(ctx.categoryUrl('bicycles'))
    },
    {
      id: 'browse_by_type',
      keywords: ['browse by type', 'categories', 'category', 'types', 'what types',
        'kinds of vehicles'],
      reply: 'We list SUVs, Sedans, Hatchbacks, Pickup Trucks, Motor Bikes and Bicycles. '
        + 'Taking you to Browse by Type…',
      action: (ctx) => ctx.scrollOrGo('#categoryGrid', 'index.html#categoryGrid')
    },
    {
      id: 'featured',
      keywords: ['featured', 'feature vehicles', 'featured vehicles', 'recommended',
        'best vehicles', 'top vehicles', 'highlights'],
      reply: 'Here are our featured vehicles…',
      action: (ctx) => ctx.scrollOrGo('#featuredGrid', 'index.html#featuredGrid')
    },
    {
      id: 'budget',
      keywords: ['budget', 'cheap', 'cheapest', 'affordable', 'low price', 'lowest price',
        'under', 'economical', 'price range'],
      // Handled specially: looks up the lowest-priced vehicles from the API.
      action: (ctx) => ctx.showBudgetVehicles()
    },
    {
      id: 'feature_my_vehicle',
      keywords: ['feature my vehicle', 'feature my car', 'sell my car', 'sell my vehicle',
        'advertise', 'list my car', 'list my vehicle', 'post my car'],
      reply: 'Great! I will open our contact form with the subject already set to '
        + '“Feature My Vehicle” — just fill in your details and we will get back to you.',
      action: (ctx) => ctx.go('contact.html?subject=Feature%20My%20Vehicle')
    },
    {
      id: 'contact',
      keywords: ['contact', 'contact us', 'get in touch', 'phone', 'call', 'email',
        'reach you', 'message you', 'talk to someone'],
      reply: 'Opening our contact page — you can call, email or send us a message there.',
      action: (ctx) => ctx.go('contact.html')
    },
    {
      id: 'location',
      keywords: ['location', 'where are you', 'address', 'directions', 'map', 'find you',
        'showroom', 'located'],
      reply: 'We are based in Quetta, Pakistan. Opening the map for you…',
      action: (ctx) => {
        window.open('https://www.google.com/maps/search/?api=1&query=Quetta,Pakistan',
          '_blank', 'noopener');
      }
    },
    {
      id: 'working_hours',
      keywords: ['working hours', 'opening hours', 'open', 'timing', 'timings', 'hours',
        'when are you open', 'closed', 'friday'],
      reply: WORKING_HOURS
    },
    {
      id: 'inspection',
      keywords: ['inspection', 'inspection report', 'condition', 'rating', 'checked',
        'verified', 'quality check'],
      reply: 'Every listed vehicle has a WheelMart Inspection Report covering exterior, '
        + 'engine, suspension, interior and AC — with an overall rating out of 10.',
      action: (ctx) => ctx.scrollTo('#inspectionBlock')
    },
    {
      id: 'about_vehicle',
      keywords: ['about this vehicle', 'tell me about this vehicle', 'vehicle details',
        'more details', 'specifications', 'specs'],
      reply: 'Here are the full details for this vehicle…',
      action: (ctx) => ctx.scrollTo('#aboutBlock, .spec-grid')
    },
    {
      id: 'gallery',
      keywords: ['gallery', 'photos', 'pictures', 'images', 'show gallery', 'more photos'],
      reply: 'Opening the photo gallery…',
      action: (ctx) => ctx.scrollTo('.gallery')
    },
    {
      id: 'zoom',
      keywords: ['zoom', 'zoom image', 'enlarge', 'bigger picture', 'full screen',
        'close up', 'closer look'],
      reply: 'Opening the image viewer — you can zoom in and out and drag to pan.',
      action: (ctx) => ctx.openLightbox()
    },
    {
      id: 'about',
      keywords: ['about', 'about wheelmart', 'who are you', 'company', 'qazi motors',
        'your story', 'team'],
      reply: 'WheelMart is a modern vehicle marketplace founded by Muhammad Zamran and '
        + 'powered by Qazi Motors. Opening our About page…',
      action: (ctx) => ctx.go('about.html')
    },
    {
      id: 'financing',
      keywords: ['finance', 'financing', 'instalment', 'installment', 'loan', 'lease',
        'emi', 'payment plan'],
      reply: 'For payment or instalment questions, please contact us directly and our '
        + 'team will talk you through the options.',
      action: (ctx) => ctx.go('contact.html')
    },
    {
      id: 'trade_in',
      keywords: ['trade in', 'trade-in', 'exchange', 'swap my car'],
      reply: 'We do consider trade-ins. Send us a message with your vehicle details and '
        + 'we will get back to you.',
      action: (ctx) => ctx.go('contact.html')
    },
    {
      id: 'greeting',
      keywords: ['hi', 'hello', 'hey', 'salam', 'assalam', 'aoa', 'good morning',
        'good evening', 'good afternoon'],
      reply: 'Hello! 👋 How can I help you today? You can ask me to browse vehicles, '
        + 'show a category, check our working hours, or get in touch.'
    },
    {
      id: 'thanks',
      keywords: ['thanks', 'thank you', 'shukriya', 'appreciate', 'great', 'awesome'],
      reply: 'You are very welcome! Is there anything else I can help you with?'
    },
    {
      id: 'bye',
      keywords: ['bye', 'goodbye', 'see you', 'khuda hafiz', 'that is all', 'nothing else'],
      reply: 'Thank you for visiting WheelMart. Buy. Sell. Drive. 🚗'
    }
  ];

  /** Quick-action buttons shown under the welcome message. */
  const QUICK_ACTIONS = [
    { label: '🚗 Browse Vehicles', message: 'Browse Vehicles' },
    { label: '⭐ Featured Vehicles', message: 'Featured Vehicles' },
    { label: '🚙 Browse by Type', message: 'Browse by Type' },
    { label: '💰 Budget Vehicles', message: 'Budget Vehicles' },
    { label: '📞 Contact Us', message: 'Contact Us' },
    { label: '📍 Our Location', message: 'Where are you located?' },
    { label: '🚘 Feature My Vehicle', message: 'Feature My Vehicle' },
    { label: 'ℹ️ About WheelMart', message: 'About WheelMart' }
  ];

  /** Shown when nothing matches. */
  const FALLBACK =
    "I'm sorry, I couldn't understand your request.\n\nYou can ask me things like:\n"
    + '• Browse Vehicles • Show SUVs • Featured Vehicles • Contact WheelMart '
    + '• Working Hours • Feature My Vehicle • About WheelMart';

  /**
   * Scores an intent against the visitor's message.
   * Longer keyword matches win, so "browse by type" beats plain "browse".
   */
  function match(text) {
    const input = ' ' + text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ') + ' ';

    let best = null;
    let bestScore = 0;

    INTENTS.forEach((intent) => {
      intent.keywords.forEach((keyword) => {
        const needle = ' ' + keyword.toLowerCase() + ' ';
        // Whole-word containment avoids "open" matching inside "opening".
        if (input.indexOf(needle) !== -1 && keyword.length > bestScore) {
          best = intent;
          bestScore = keyword.length;
        }
      });
    });

    return best;
  }

  return { INTENTS, QUICK_ACTIONS, FALLBACK, WORKING_HOURS, match };
})();
