const multer = require('multer');

// Use memory storage so uploads are available as req.file.buffer and are not written to disk
const storage = multer.memoryStorage();
const upload = multer({ storage });

module.exports = upload;
