// Penerima data dari website Semestra Studio.
// Tempel di Apps Script milik spreadsheet, lalu ikuti docs/GOOGLE-SHEETS.md
// Isi dengan kode di alamat spreadsheet (antara /d/ dan /edit) bila skrip dibuat dari script.google.com
const SHEET_ID = '';
const HEADER = '#07363e';
const COLORS = {'Lunas': '#cfe9e4', 'DP': '#fdeec7', 'Belum lunas': '#f8dcd6', 'Dibatalkan': '#e4e4e4'};

// Jalankan sekali. Kunci rahasianya muncul di Log eksekusi
function siapkan() {
  if (typeof Drive === 'undefined') throw new Error('Tambahkan dulu Drive API lewat Layanan (+) di sebelah kiri.');
  const store = PropertiesService.getScriptProperties();
  // Proyek yang dibuat langsung di script.google.com belum punya spreadsheet
  const book = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (book) store.setProperty('sheet', book.getId());
  else if (!store.getProperty('sheet')) store.setProperty('sheet', SpreadsheetApp.create('Semestra Studio - Catatan pesanan').getId());
  console.log('Spreadsheet: ' + SpreadsheetApp.openById(store.getProperty('sheet')).getUrl());
  if (!store.getProperty('folder')) store.setProperty('folder', DriveApp.createFolder('Semestra Studio - File pesanan').getId());
  if (!store.getProperty('secret')) store.setProperty('secret', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  MailApp.getRemainingDailyQuota();
  console.log('Salin baris ini ke .env.local:\nGOOGLE_SYNC_SECRET=' + store.getProperty('secret'));
}

function doGet() {
  return ContentService.createTextOutput('Penghubung Semestra Studio aktif.');
}

function doPost(event) {
  let request = null, result;
  try { request = verified(JSON.parse(event.postData.contents)); } catch (error) { /* ditolak di bawah */ }
  if (!request) return answer({ok: false, error: 'Ditolak. Kunci rahasia tidak cocok.'});
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(60000);
    result = handle(request);
  } catch (error) {
    result = {ok: false, error: String(error && error.message || error)};
  } finally {
    lock.releaseLock();
  }
  return answer(result);
}

const answer = value => ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);

// Hanya permintaan bertanda tangan dari website dan berumur di bawah 5 menit yang diterima
function verified(message) {
  const secret = PropertiesService.getScriptProperties().getProperty('secret');
  if (!secret || typeof message.body !== 'string' || Math.abs(Date.now() - message.time) > 300000) return null;
  const expected = Utilities.computeHmacSha256Signature(message.time + '.' + message.body, secret)
    .map(byte => ((byte + 256) % 256).toString(16).padStart(2, '0')).join('');
  const given = String(message.signature);
  let difference = expected.length ^ given.length;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return difference === 0 ? JSON.parse(message.body) : null;
}

function handle(request) {
  if (request.action === 'tables') return saveTables(request);
  if (!/^SM-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(request.code)) throw new Error('Nomor pesanan tidak valid.');
  if (request.action === 'remove') {
    // Dihapus permanen, tidak lewat Sampah
    const old = orderFolder(request, false);
    if (old) Drive.Files.remove(old.getId());
    return {ok: true};
  }
  const folder = orderFolder(request, true);
  if (request.action === 'folder') return {ok: true, url: folder.getUrl()};
  if (request.action !== 'file') throw new Error('Permintaan tidak dikenal.');
  const same = folder.getFilesByName(request.name);
  const file = same.hasNext() ? same.next() : folder.createFile(Utilities.newBlob(Utilities.base64Decode(request.data), null, request.name));
  return {ok: true, url: file.getUrl()};
}

function orderFolder(request, create) {
  let folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('folder'));
  for (const name of request.trial ? ['Uji coba', request.code] : [request.code]) {
    const found = folder.getFoldersByName(name);
    if (found.hasNext()) folder = found.next();
    else if (create) folder = folder.createFolder(name);
    else return null;
  }
  return folder;
}

function saveTables(request) {
  const book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('sheet'));
  let notice = '';
  request.tables.forEach((table, index) => {
    const sheet = openSheet(book, table);
    if (table.replace && sheet.getLastRow() > 1) sheet.getRange(2, 1, sheet.getLastRow() - 1, table.head.length).clearContent();
    const last = sheet.getLastRow();
    const keys = last > 1 && !table.replace ? sheet.getRange(2, 1, last - 1, 1).getDisplayValues().map(row => row[0]) : [];
    table.rows.forEach(row => {
      const at = keys.indexOf(String(row[0])), known = at >= 0;
      if (!known) keys.push(String(row[0]));
      const line = (known ? at : keys.length - 1) + 2, range = sheet.getRange(line, 1, 1, row.length);
      if (index === 0) {
        const column = table.head.indexOf('Perlu tindakan'), before = known ? sheet.getRange(line, column + 1).getDisplayValue() : '';
        if (!known) notice = 'Pesanan baru ' + row[0];
        else if (row[column] !== before && /^(Cek bukti|Jawab pembatalan|Kirim pengembalian)/.test(row[column])) notice = row[column] + ' ' + row[0];
      }
      range.setNumberFormats([row.map(cell => typeof cell === 'number' ? '#,##0' : '@')]);
      range.setValues([row.map(cell => cell && typeof cell === 'object' ? cell.text : cell)]);
      row.forEach((cell, i) => {
        if (cell && typeof cell === 'object') sheet.getRange(line, i + 1).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(cell.text).setLinkUrl(cell.url).build());
      });
    });
  });
  if (notice && request.notice) tell(notice, request.notice, book.getUrl());
  return {ok: true, sheet: book.getUrl()};
}

function openSheet(book, table) {
  let sheet = book.getSheetByName(table.sheet);
  if (sheet) return sheet;
  sheet = book.insertSheet(table.sheet);
  sheet.getRange(1, 1, 1, table.head.length).setValues([table.head]).setBackground(HEADER).setFontColor('#ffffff').setFontWeight('bold');
  sheet.setFrozenRows(1);
  sheet.setColumnWidths(1, table.head.length, 140);
  const status = table.head.indexOf('Status pembayaran') + 1;
  if (status) {
    const range = sheet.getRange(2, status, 999, 1);
    sheet.setConditionalFormatRules(Object.keys(COLORS).map(name => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(name).setBackground(COLORS[name]).setRanges([range]).build()));
  }
  return sheet;
}

// Penerima tambahan diisi di Setelan proyek, Properti skrip, dengan nama email_tim (pisahkan dengan koma).
// Gagal mengirim email tidak boleh menggagalkan pencatatan
function tell(subject, detail, url) {
  try {
    const team = PropertiesService.getScriptProperties().getProperty('email_tim');
    const to = [Session.getEffectiveUser().getEmail()].concat(team ? team.split(',').map(address => address.trim()).filter(Boolean) : []);
    if (MailApp.getRemainingDailyQuota() >= to.length) MailApp.sendEmail(to.join(','), subject, detail + '\n\nBuka halaman admin website untuk menindaklanjuti.\nCatatan: ' + url);
  } catch (error) {
    console.error(error);
  }
}
