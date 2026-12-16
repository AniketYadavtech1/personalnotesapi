const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const generateToken = require("../utils/generateToken");
const crypto = require("crypto");
const transporter = require("../config/mailer");


const signup = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required"
            });
        }
        const cleanName = typeof name === "string" ? name.trim() : "";
        const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
        if (!cleanName || !cleanEmail) {
            return res.status(400).json({
                success: false,
                message: "Name and email cannot be empty"
            });
        }
        if (cleanName.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Name cannot exceed 100 characters"
            });
        }
        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters"
            });
        }
        const existingUser = await pool.query(
            "SELECT id FROM public.users WHERE email = $1",
            [cleanEmail]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }
        const hashedPassword = await bcrypt.hash(password, 12);
        const result = await pool.query(
            `INSERT INTO public.users (name, email, password)
             VALUES ($1, $2, $3)
             RETURNING id, name, email, is_active, created_at, updated_at`,
            [cleanName, cleanEmail, hashedPassword]
        );
        const user = result.rows[0];
        const token = generateToken(user.id);
        return res.status(201).json({
            success: true,
            message: "Registration successful",
            token,
            user
        });

    } catch (error) {
        console.error("Signup error:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};



const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
        if (!cleanEmail || typeof password !== "string") {
            return res.status(400).json({
                success: false,
                message: "Valid email and password are required"
            });
        }

        const result = await pool.query(
            `SELECT id, name, email, password, is_active, created_at, updated_at
             FROM public.users
             WHERE email = $1`,
            [cleanEmail]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const user = result.rows[0];

        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordCorrect) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (!user.is_active) {
            return res.status(403).json({
                success: false,
                message: "Account is deactivated. Please contact support."
            });
        }

        const token = generateToken(user.id);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                is_active: user.is_active,
                created_at: user.created_at,
                updated_at: user.updated_at
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


const getProfile = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, name, email, is_active, created_at, updated_at
             FROM public.users
             WHERE id = $1`,
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Profile fetched successfully",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};




const sendOtp = async (req, res) => {
    try {
        const { email } = req.body;

        if (typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

       
        const userResult = await pool.query(
            `SELECT id, name, email, is_active
             FROM public.users
             WHERE LOWER(email) = $1`,
            [normalizedEmail]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Email is not registered"
            });
        }

        if (!userResult.rows[0].is_active) {
            return res.status(403).json({
                success: false,
                message: "Account is deactivated"
            });
        }

        const otp = crypto.randomInt(100000, 1000000).toString();

       
        const otpHash = await bcrypt.hash(otp, 10);

      
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

     
        await pool.query(
            `DELETE FROM public.email_otps
             WHERE email = $1 AND purpose = $2`,
            [normalizedEmail, "login"]
        );

     
        await pool.query(
            `INSERT INTO public.email_otps
             (email, purpose, otp_hash, expires_at, attempts, created_at)
             VALUES ($1, $2, $3, $4, 0, NOW())`,
            [normalizedEmail, "login", otpHash, expiresAt]
        );

        try {
          
            await transporter.sendMail({
                from: `"My Application" <${process.env.EMAIL_USER}>`,
                to: normalizedEmail,
                subject: "Your Login Verification OTP",
                html: `
                    <div style="font-family: Arial; padding: 20px;">
                        <h2>Email Verification</h2>
                        <p>Your login OTP is:</p>
                        <h1 style="color: blue;">${otp}</h1>
                        <p>This OTP expires in 5 minutes.</p>
                        <p>Do not share this OTP with anyone.</p>
                    </div>
                `
            });

        } catch (mailError) {
            console.error("Nodemailer Error:", mailError);

          
            await pool.query(
                `DELETE FROM public.email_otps
                 WHERE email = $1 AND purpose = $2`,
                [normalizedEmail, "login"]
            );

            return res.status(502).json({
                success: false,
                message: "Unable to send OTP email. Please try again."
            });
        }

        return res.status(200).json({
            success: true,
            message: "OTP sent successfully. Please check your email."
        });

    } catch (error) {
        console.error("Send OTP Controller Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to send OTP"
        });
    }
};




const verifyOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({
                success: false,
                message: "Email and OTP are required",
            });
        }

        if (!/^\d{6}$/.test(String(otp))) {
            return res.status(400).json({
                success: false,
                message: "OTP must contain 6 digits",
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const otpResult = await pool.query(
            `SELECT * FROM email_otps
             WHERE email = $1
             ORDER BY created_at DESC
             LIMIT 1`,
            [normalizedEmail]
        );

        if (otpResult.rows.length === 0) {
            return res.status(400).json({
                success: false,
                message: "OTP not found. Please request a new OTP",
            });
        }

        const otpRecord = otpResult.rows[0];

     
        if (new Date(otpRecord.expires_at) < new Date()) {
            await pool.query(
                "DELETE FROM email_otps WHERE id = $1",
                [otpRecord.id]
            );

            return res.status(400).json({
                success: false,
                message: "OTP expired. Please request a new OTP",
            });
        }

        if (otpRecord.attempts >= 5) {
            await pool.query(
                "DELETE FROM email_otps WHERE id = $1",
                [otpRecord.id]
            );

            return res.status(429).json({
                success: false,
                message: "Too many attempts. Request a new OTP",
            });
        }

       
        const isMatch = await bcrypt.compare(
            String(otp),
            otpRecord.otp_hash
        );

        if (!isMatch) {
            await pool.query(
                "UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1",
                [otpRecord.id]
            );

            return res.status(400).json({
                success: false,
                message: "Invalid OTP",
            });
        }

       
        await pool.query(
            "DELETE FROM email_otps WHERE id = $1",
            [otpRecord.id]
        );

     
        const userResult = await pool.query(
            `SELECT id, name, email, is_active, created_at, updated_at
             FROM public.users
             WHERE LOWER(email) = $1`,
            [normalizedEmail]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        const user = userResult.rows[0];

        if (!user.is_active) {
            return res.status(403).json({
                success: false,
                message: "Account is deactivated. Please contact support.",
            });
        }

       
        const token = generateToken(user.id);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user,
        });

    } catch (error) {
        console.error("Verify OTP Error:", error);

        return res.status(500).json({
            success: false,
            message: "OTP verification failed",
        });
    }
};



module.exports = {
    signup,
    login,
    getProfile,
    sendOtp,
    verifyOtp,
};
