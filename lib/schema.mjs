// Dijalankan saat Durable Object mulai
export const schema = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('keuangan','anggota')),
  password TEXT, totp TEXT, totpPending TEXT, totpStep INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1, setupHash TEXT, setupUntil INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE TABLE IF NOT EXISTS sessions (
  hash TEXT PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seenAt INTEGER NOT NULL, expiresAt INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY, key TEXT UNIQUE, requestId TEXT UNIQUE, fingerprint TEXT,
  source TEXT NOT NULL CHECK (source IN ('web','admin')),
  name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, org TEXT NOT NULL,
  items TEXT NOT NULL, deadline TEXT NOT NULL, brief TEXT NOT NULL, materials TEXT NOT NULL,
  rate TEXT, total INTEGER, extras TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL, revisions INTEGER NOT NULL DEFAULT 0,
  assignees TEXT NOT NULL DEFAULT '[]', checkedBy TEXT,
  cancelReason TEXT, refund INTEGER NOT NULL DEFAULT 0, keepData INTEGER NOT NULL DEFAULT 0,
  createdAt INTEGER NOT NULL, closedAt INTEGER, purgedAt INTEGER
) STRICT;
CREATE INDEX IF NOT EXISTS orders_created ON orders(createdAt DESC);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY, number TEXT NOT NULL UNIQUE, orderId TEXT NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL CHECK (kind IN ('dp','pelunasan','tambahan')),
  data TEXT NOT NULL, amount INTEGER NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','paid','void')),
  issuedAt INTEGER NOT NULL, dueAt INTEGER NOT NULL, voidNote TEXT
) STRICT;
CREATE INDEX IF NOT EXISTS invoices_order ON invoices(orderId);
CREATE INDEX IF NOT EXISTS invoices_open ON invoices(orderId) WHERE status='open';
CREATE UNIQUE INDEX IF NOT EXISTS invoices_single ON invoices(orderId,kind) WHERE status <> 'void' AND kind <> 'tambahan';

CREATE TABLE IF NOT EXISTS receipts (
  id INTEGER PRIMARY KEY, number TEXT NOT NULL UNIQUE, invoiceId INTEGER NOT NULL UNIQUE REFERENCES invoices(id),
  amount INTEGER NOT NULL, remaining INTEGER NOT NULL, method TEXT NOT NULL,
  verifiedBy TEXT NOT NULL, receivedAt INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY, invoiceId INTEGER NOT NULL REFERENCES invoices(id), amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'creating', transactionId TEXT, qrUrl TEXT,
  createdAt INTEGER NOT NULL, startedAt INTEGER NOT NULL DEFAULT 0, checkedAt INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS payments_active ON payments(invoiceId) WHERE status IN ('creating','pending');

CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY, orderId TEXT NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL CHECK (kind IN ('bahan','bukti')), name TEXT NOT NULL,
  size INTEGER NOT NULL, createdAt INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS files_order ON files(orderId);

-- Isi file, dipotong karena satu baris maksimal 2 MB
CREATE TABLE IF NOT EXISTS file_parts (
  fileId TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE, part INTEGER NOT NULL, data BLOB NOT NULL,
  PRIMARY KEY (fileId,part)
) STRICT, WITHOUT ROWID;

-- Tagihan yang dibuktikan file ini, dan salinannya di Google Drive
CREATE TABLE IF NOT EXISTS file_meta (
  fileId TEXT PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE,
  invoiceId INTEGER REFERENCES invoices(id), rejected TEXT, driveUrl TEXT
) STRICT;

-- Cara bayar yang dipilih pelanggan untuk satu tagihan
CREATE TABLE IF NOT EXISTS pay_choices (
  invoiceId INTEGER PRIMARY KEY REFERENCES invoices(id), method TEXT NOT NULL CHECK (method IN ('qr','gopay'))
) STRICT;

-- Tautan file hasil, dibuka untuk pelanggan setelah pesanan lunas dan diserahkan
CREATE TABLE IF NOT EXISTS results (
  orderId TEXT PRIMARY KEY REFERENCES orders(id), url TEXT NOT NULL
) STRICT;

-- Bahan hanya dikirim sekali lewat website, sisanya lewat WhatsApp
CREATE TABLE IF NOT EXISTS materials_sent (
  orderId TEXT PRIMARY KEY REFERENCES orders(id), at INTEGER NOT NULL
) STRICT;

-- Draf yang diperiksa pelanggan. Baris terakhir yang berlaku
CREATE TABLE IF NOT EXISTS drafts (
  id INTEGER PRIMARY KEY, orderId TEXT NOT NULL REFERENCES orders(id), url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu','disetujui','revisi','ditolak','diganti')),
  request TEXT, answer TEXT, createdAt INTEGER NOT NULL, answeredAt INTEGER
) STRICT;
CREATE INDEX IF NOT EXISTS drafts_order ON drafts(orderId);

-- Lampiran permintaan revisi, tersimpan di files sebagai bahan
CREATE TABLE IF NOT EXISTS revision_files (
  fileId TEXT PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE, draftId INTEGER NOT NULL REFERENCES drafts(id)
) STRICT;

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, orderId TEXT NOT NULL REFERENCES orders(id), at INTEGER NOT NULL,
  actor TEXT NOT NULL, text TEXT NOT NULL, shared INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE INDEX IF NOT EXISTS events_order ON events(orderId);

-- Pembatalan: pengajuan pelanggan, jawaban tim, dan pengembalian dananya
CREATE TABLE IF NOT EXISTS cancellations (
  id INTEGER PRIMARY KEY, orderId TEXT NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL CHECK (kind IN ('pelanggan','terlambat','studio')), stage TEXT NOT NULL, reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu','disetujui','ditolak','ditarik')),
  answer TEXT, createdAt INTEGER NOT NULL, answeredAt INTEGER, refundedAt INTEGER
) STRICT;
CREATE INDEX IF NOT EXISTS cancellations_order ON cancellations(orderId);
CREATE UNIQUE INDEX IF NOT EXISTS cancellations_open ON cancellations(orderId) WHERE status='menunggu';

-- Pemberitahuan tim, dikirim ke Telegram oleh lib/notices.ts
CREATE TABLE IF NOT EXISTS notices (
  id INTEGER PRIMARY KEY, orderId TEXT NOT NULL REFERENCES orders(id), at INTEGER NOT NULL, text TEXT NOT NULL,
  sentAt INTEGER, tries INTEGER NOT NULL DEFAULT 0, nextAt INTEGER NOT NULL DEFAULT 0, error TEXT
) STRICT;
CREATE INDEX IF NOT EXISTS notices_failed ON notices(id) WHERE sentAt IS NULL AND error IS NOT NULL;

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY, orderId TEXT NOT NULL UNIQUE REFERENCES orders(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5), text TEXT NOT NULL, name TEXT NOT NULL,
  service TEXT NOT NULL, portfolio INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru','tampil','sembunyi')), createdAt INTEGER NOT NULL
) STRICT;

-- Batas percobaan yang tetap berlaku walau server dimuat ulang
CREATE TABLE IF NOT EXISTS limits (name TEXT PRIMARY KEY, count INTEGER NOT NULL, resetAt INTEGER NOT NULL) STRICT, WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, value INTEGER NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;

-- Antrean ke Google Sheets. Terisi sendiri setiap pesanan berubah, dikosongkan lib/google.ts
CREATE TABLE IF NOT EXISTS sync (
  orderId TEXT PRIMARY KEY REFERENCES orders(id), version INTEGER NOT NULL DEFAULT 1, sent INTEGER NOT NULL DEFAULT 0,
  tries INTEGER NOT NULL DEFAULT 0, nextAt INTEGER NOT NULL DEFAULT 0, error TEXT
) STRICT;
CREATE INDEX IF NOT EXISTS sync_due ON sync(nextAt) WHERE sent<version;
CREATE TRIGGER IF NOT EXISTS sync_order AFTER UPDATE ON orders BEGIN
  INSERT INTO sync(orderId) VALUES(NEW.id) ON CONFLICT(orderId) DO UPDATE SET version=version+1,tries=0,nextAt=0;
END;
CREATE TRIGGER IF NOT EXISTS sync_event AFTER INSERT ON events BEGIN
  INSERT INTO sync(orderId) VALUES(NEW.orderId) ON CONFLICT(orderId) DO UPDATE SET version=version+1,tries=0,nextAt=0;
END;
`;
