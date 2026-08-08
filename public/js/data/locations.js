/**
 * WheelMart — Location data for the vehicle form.
 *
 * Worldwide country list with states/provinces and major cities for the
 * markets most relevant to WheelMart. Any country not listed here (or any
 * city/state missing from a list) can still be entered manually via the
 * "Other…" option, so this data never blocks the admin.
 */

window.WM = window.WM || {};

WM.locations = (function () {
  'use strict';

  /**
   * Each entry: [ states[], cities[] ]
   * An empty array means "no predefined list — use a free-text input".
   */
  const DATA = {
    Pakistan: {
      states: [
        'Punjab',
        'Sindh',
        'Khyber Pakhtunkhwa (KPK)',
        'Balochistan',
        'Islamabad Capital Territory (ICT)',
        'Gilgit-Baltistan (GB)',
        'Azad Jammu & Kashmir (AJK)'
      ],
      cities: [
        'Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Quetta', 'Peshawar',
        'Faisalabad', 'Multan', 'Hyderabad', 'Gujranwala', 'Sialkot', 'Sukkur',
        'Bahawalpur', 'Sargodha', 'Abbottabad', 'Mardan', 'Gwadar', 'Chaman',
        'Gilgit', 'Skardu', 'Muzaffarabad', 'Mirpur'
      ]
    },
    'United Arab Emirates': {
      states: ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Fujairah', 'Ras Al Khaimah', 'Umm Al Quwain'],
      cities: ['Dubai', 'Abu Dhabi', 'Sharjah', 'Al Ain', 'Ajman', 'Fujairah', 'Ras Al Khaimah']
    },
    'Saudi Arabia': {
      states: ['Riyadh', 'Makkah', 'Madinah', 'Eastern Province', 'Asir', 'Tabuk', 'Qassim'],
      cities: ['Riyadh', 'Jeddah', 'Makkah', 'Madinah', 'Dammam', 'Khobar', 'Taif', 'Tabuk']
    },
    Japan: {
      states: ['Tokyo', 'Osaka', 'Kanagawa', 'Aichi', 'Hokkaido', 'Fukuoka', 'Kyoto', 'Hyogo'],
      cities: ['Tokyo', 'Osaka', 'Yokohama', 'Nagoya', 'Sapporo', 'Fukuoka', 'Kyoto', 'Kobe', 'Kawasaki']
    },
    'United Kingdom': {
      states: ['England', 'Scotland', 'Wales', 'Northern Ireland'],
      cities: ['London', 'Birmingham', 'Manchester', 'Leeds', 'Glasgow', 'Liverpool',
        'Bristol', 'Sheffield', 'Edinburgh', 'Cardiff', 'Belfast']
    },
    'United States': {
      states: ['California', 'Texas', 'Florida', 'New York', 'Illinois', 'Pennsylvania',
        'Ohio', 'Georgia', 'Michigan', 'Washington', 'Arizona', 'New Jersey'],
      cities: ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia',
        'San Antonio', 'San Diego', 'Dallas', 'Seattle', 'Atlanta', 'Miami']
    },
    Canada: {
      states: ['Ontario', 'Quebec', 'British Columbia', 'Alberta', 'Manitoba', 'Saskatchewan', 'Nova Scotia'],
      cities: ['Toronto', 'Montreal', 'Vancouver', 'Calgary', 'Edmonton', 'Ottawa', 'Winnipeg']
    },
    Australia: {
      states: ['New South Wales', 'Victoria', 'Queensland', 'Western Australia',
        'South Australia', 'Tasmania', 'Australian Capital Territory'],
      cities: ['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide', 'Canberra', 'Hobart']
    },
    India: {
      states: ['Maharashtra', 'Delhi', 'Karnataka', 'Tamil Nadu', 'Gujarat',
        'Uttar Pradesh', 'West Bengal', 'Punjab', 'Rajasthan'],
      cities: ['Mumbai', 'Delhi', 'Bengaluru', 'Chennai', 'Hyderabad', 'Ahmedabad',
        'Kolkata', 'Pune', 'Jaipur', 'Lucknow']
    },
    China: {
      states: ['Beijing', 'Shanghai', 'Guangdong', 'Jiangsu', 'Zhejiang', 'Sichuan', 'Shandong'],
      cities: ['Beijing', 'Shanghai', 'Guangzhou', 'Shenzhen', 'Chengdu', 'Hangzhou', 'Nanjing']
    },
    Germany: {
      states: ['Bavaria', 'Berlin', 'Hamburg', 'Hesse', 'North Rhine-Westphalia',
        'Baden-Württemberg', 'Saxony'],
      cities: ['Berlin', 'Munich', 'Hamburg', 'Frankfurt', 'Cologne', 'Stuttgart', 'Düsseldorf']
    },
    Turkey: {
      states: ['Istanbul', 'Ankara', 'Izmir', 'Bursa', 'Antalya', 'Adana', 'Konya'],
      cities: ['Istanbul', 'Ankara', 'Izmir', 'Bursa', 'Antalya', 'Adana', 'Gaziantep']
    },
    Malaysia: {
      states: ['Selangor', 'Kuala Lumpur', 'Johor', 'Penang', 'Sabah', 'Sarawak', 'Perak'],
      cities: ['Kuala Lumpur', 'George Town', 'Johor Bahru', 'Ipoh', 'Kuching', 'Kota Kinabalu', 'Shah Alam']
    },
    Singapore: { states: [], cities: ['Singapore'] },
    Qatar: { states: ['Doha', 'Al Rayyan', 'Al Wakrah'], cities: ['Doha', 'Al Rayyan', 'Al Wakrah', 'Lusail'] },
    Oman: { states: ['Muscat', 'Dhofar', 'Al Batinah'], cities: ['Muscat', 'Salalah', 'Sohar', 'Nizwa'] },
    Kuwait: { states: ['Al Asimah', 'Hawalli', 'Farwaniya'], cities: ['Kuwait City', 'Hawalli', 'Salmiya'] },
    Bahrain: { states: ['Capital', 'Muharraq', 'Northern'], cities: ['Manama', 'Muharraq', 'Riffa'] },
    'South Africa': {
      states: ['Gauteng', 'Western Cape', 'KwaZulu-Natal', 'Eastern Cape'],
      cities: ['Johannesburg', 'Cape Town', 'Durban', 'Pretoria', 'Port Elizabeth']
    },
    'South Korea': {
      states: ['Seoul', 'Busan', 'Incheon', 'Gyeonggi', 'Daegu'],
      cities: ['Seoul', 'Busan', 'Incheon', 'Daegu', 'Daejeon', 'Gwangju']
    },
    Thailand: {
      states: ['Bangkok', 'Chiang Mai', 'Phuket', 'Chonburi'],
      cities: ['Bangkok', 'Chiang Mai', 'Phuket', 'Pattaya', 'Hat Yai']
    },
    Afghanistan: {
      states: ['Kabul', 'Kandahar', 'Herat', 'Balkh', 'Nangarhar'],
      cities: ['Kabul', 'Kandahar', 'Herat', 'Mazar-i-Sharif', 'Jalalabad']
    },
    Iran: {
      states: ['Tehran', 'Isfahan', 'Fars', 'Khorasan Razavi'],
      cities: ['Tehran', 'Mashhad', 'Isfahan', 'Shiraz', 'Tabriz', 'Zahedan']
    },
    Bangladesh: {
      states: ['Dhaka', 'Chittagong', 'Khulna', 'Rajshahi', 'Sylhet'],
      cities: ['Dhaka', 'Chittagong', 'Khulna', 'Rajshahi', 'Sylhet']
    }
  };

  /** Sorted list of supported country names. */
  function countries() {
    return Object.keys(DATA).sort((a, b) => a.localeCompare(b));
  }

  function statesFor(country) {
    return DATA[country] ? DATA[country].states.slice() : [];
  }

  function citiesFor(country) {
    return DATA[country] ? DATA[country].cities.slice() : [];
  }

  return { countries, statesFor, citiesFor };
})();
