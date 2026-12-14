
const crypto = require("crypto");

const generateOTP = () => {
    return crypto.randomInt(100000, 1000000).toString();
};


const hashOTP = (otp) => {
    return crypto
        .createHmac("sha256", process.env.OTP_SECRET)
        .update(otp)
        .digest("hex");
};

const compareOTP = (otp, storedHash) => {
    const hash = hashOTP(otp);

    const hashBuffer = Buffer.from(hash, "hex");
    const storedBuffer = Buffer.from(storedHash, "hex");

    return (
        hashBuffer.length === storedBuffer.length &&
        crypto.timingSafeEqual(hashBuffer, storedBuffer)
    );
};

module.exports = {
    generateOTP,
    hashOTP,
    compareOTP
};
