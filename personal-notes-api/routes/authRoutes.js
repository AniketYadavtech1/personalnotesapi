const express = require("express");

const router = express.Router();

const {
    signup,
    login,
    getProfile,
    sendOtp,
    verifyOtp
} = require("../controllers/authController");

const authMiddleware = require("../middleware/authMiddleware");
router.post("/signup", signup);
router.post("/login", login);
router.get("/profile", authMiddleware, getProfile);
router.post("/send-otp", sendOtp);
router.post("/verify-otp", verifyOtp);

module.exports = router;
