const crypto = require('crypto');

const generateOtp = (length = 6) => {
  if (!Number.isInteger(length) || length < 4 || length > 10) {
    throw new Error('OTP length must be an integer between 4 and 10');
  }

  const min = 10 ** (length - 1);
  const max = 10 ** length - 1;

  return String(crypto.randomInt(min, max + 1));
};

const sendOtp = async (recipient, otp = generateOtp()) => {
  if (!recipient || String(recipient).trim() === '') {
    throw new Error('OTP recipient is required');
  }

  const cleanRecipient = String(recipient).trim();

  if (process.env.NODE_ENV !== 'production') {
    console.log(`OTP for ${cleanRecipient}: ${otp}`);
    return {
      success: true,
      recipient: cleanRecipient,
      otp,
      message: 'OTP logged in development mode',
    };
  }

  throw new Error('OTP delivery provider is not configured');
};

module.exports = {
  generateOtp,
  sendOtp,
};
