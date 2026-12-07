// Dimuat lewat `node --import` oleh `npm test` sebelum modul aplikasi diimpor (QA-01).
// NODE_ENV kosong kini berarti production, jadi test run harus memilih mode test secara eksplisit.
// dotenv tidak menimpa variabel yang sudah di-set, sehingga nilai NODE_ENV di be/.env tidak berlaku di sini.
process.env.NODE_ENV = "test";
