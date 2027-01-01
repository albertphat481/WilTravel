const WIL_COMPANY_INFO = {
  "name": "CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ DU LỊCH WILTRAVEL",
  "shortName": "WILTravel",
  "address": "72/10/6 Văn Chung, Quận Tân Bình, TP. Hồ Chí Minh",
  "hotlines": [
    "0905 025 737",
    "0902 353 648"
  ],
  "email": "info@wil-travel.com",
  "website": "https://wil-travel.com",
  "source": "https://wil-travel.com/lien-he.html"
};
WIL_COMPANY_INFO.hotlineFormatted = WIL_COMPANY_INFO.hotlines.join(' - ');
function normalizeSearch(value) {
  return String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g,'d').replace(/[^a-z0-9]/g,'');
}
function matchesTour(t, query) {
  const key = normalizeSearch(query);
  return [t.name, t.code, ...t.category, ...t.highlights].some(v => normalizeSearch(v).includes(key));
}
if (typeof module !== 'undefined') module.exports = {WIL_COMPANY_INFO, matchesTour};
else window.WIL_COMPANY_INFO = WIL_COMPANY_INFO;
