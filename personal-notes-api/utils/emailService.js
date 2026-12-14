
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

const sendOTPEmail = async (email, otp, purpose) => {

    const isSignup = purpose === "signup";

    const subject = isSignup
        ? "Verify Your Email - Personal Notes"
        : "Login Verification OTP - Personal Notes";

    const message = isSignup
        ? "Use this OTP to verify your email address."
        : "Use this OTP to complete your login.";

    await transporter.sendMail({
        from: `"Personal Notes" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: subject,
        html: `
            <div style="
                font-family: Arial;
                max-width: 500px;
                margin: auto;
                padding: 25px;
                border: 1px solid #ddd;
                border-radius: 10px;
            ">
                <h2>Personal Notes</h2>

                <p>${message}</p>

                <h1 style="
                    background: #f2f2f2;
                    padding: 15px;
                    text-align: center;
                    letter-spacing: 10px;
                ">
                    ${otp}
                </h1>

                <p>OTP expires in 5 minutes.</p>

                <p>Do not share this OTP with anyone.</p>

                <p>Thank you!</p>
            </div>
        `
    });
};

module.exports = sendOTPEmail;
