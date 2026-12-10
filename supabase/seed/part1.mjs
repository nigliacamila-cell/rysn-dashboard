const A = {duo: 'RYSN Body Renewal Duo', moisture: 'Midlife skin needs more than moisture', sleeveless: 'The sleeveless top can come back'};
// date, ad, impressions, clicks, spend, saved_at
const G = `11-18 duo 408 6 11.61;11-18 moisture 251 3 11.99;11-18 sleeveless 118 2 3.11;11-19 duo 122 2 2.37;11-19 moisture 142 13 19.08;11-19 sleeveless 33 0 0;11-20 duo 36 1 1.83;11-20 moisture 44 2 3.32;11-20 sleeveless 6 0 0;11-21 duo 336 8 19.28;11-21 moisture 178 4 12.16;11-21 sleeveless 41 0 0;11-22 duo 269 6 40.09;11-22 moisture 232 5 3.4;11-22 sleeveless 58 0 0;11-23 duo 183 4 21.41;11-23 moisture 177 4 13.87;11-23 sleeveless 20 0 0;11-24 duo 198 4 9.92;11-24 moisture 169 5 29.25;11-24 sleeveless 56 0 0;11-25 duo 154 3 14.92;11-25 moisture 177 3 13.82;11-25 sleeveless 24 0 0;11-26 duo 145 3 12.98;11-26 moisture 114 1 3.23;11-26 sleeveless 46 0 0;11-27 duo 192 3 8.79;11-27 moisture 62 2 1.22;11-27 sleeveless 32 0 0;11-28 duo 132 0 0;11-28 moisture 50 1 1.31;11-28 sleeveless 8 0 0;11-29 duo 319 3 18.5;11-29 moisture 204 4 27;11-29 sleeveless 43 0 0;11-30 duo 268 3 24.53;11-30 moisture 134 2 17;11-30 sleeveless 21 0 0;12-01 duo 163 3 13.69;12-01 moisture 99 3 25.5;12-01 sleeveless 8 0 0;12-02 duo 260 5 28.49;12-02 moisture 102 1 5.86;12-02 sleeveless 9 0 0;12-03 duo 265 5 8.45;12-03 moisture 81 2 5.27;12-03 sleeveless 2 0 0;12-04 duo 12 1 0.18;12-04 moisture 1 0 0;12-05 duo 3 0 0;12-05 moisture 1 0 0;12-06 duo 274 4 26.53;12-06 moisture 122 2 12.51;12-06 sleeveless 3 0 0`;
export const part1 = {
  classifications: {
    1001: {class: 'Test/internal', note: 'Rosalyn', order: '#1001'},
    1002: {class: 'Known', note: 'Confirmed by Camila', order: '#1002'},
    1003: {class: 'Known', note: 'Confirmed by Camila', order: '#1003'},
    1004: {class: 'New', order: '#1004'},
    1005: {class: 'Known', note: 'Probable, RYSNSKINCARE20 code', order: '#1005'},
    1006: {class: 'New', order: '#1006'},
  },
  manual: {
    chatgpt_to_1130: {channel: 'ChatGPT', clicks: 92, cpc: 3.31, ctr: 0.019, impressions: 4835, source: 'manual', spend: 304.45},
    meta_to_1130: {channel: 'Meta', clicks: 35, cpc: 5.99, ctr: 0.014, impressions: 2502, source: 'manual', spend: 209.74},
  },
  layout: {current: {hidden: ['pace'], updated_at: '2026-12-09T20:31:46.368Z'}},
  chatgpt_daily: Object.fromEntries(G.split(';').map((r) => {
    const [d, k, imp, cl, sp] = r.split(' '); const date = '2026-' + d;
    return [date + '_' + k, {ad: A[k], clicks: +cl, conversions: 0, date, impressions: +imp, saved_at: date < '2026-11-29' ? '2026-12-04' : '2026-12-07', spend: +sp}];
  })),
};
