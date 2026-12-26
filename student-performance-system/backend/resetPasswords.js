const User = require('./models/User'); // Adjust path as necessary
const { testFirebaseConnection } = require('./utils/firebase');

const resetPasswords = async () => {
  try {
    const status = await testFirebaseConnection();
    if (!status.connected) {
      throw new Error(status.error || 'Failed to connect to Firebase Firestore');
    }
    console.log(`Connected to Firebase Firestore (prefix: "${status.prefix}")`);

    const users = await User.find({}).select('+password');
    console.log(`Found ${users.length} users.`);

    for (const user of users) {
      if (user.role === 'admin') {
        user.password = 'admin123';
      } else {
        // For students and faculty, set password to email@123 as requested or as per seed
        user.password = `${user.email}@123`;
      }
      
      // Save user to trigger the pre-save hook which hashes the plain text password
      await user.save();
      console.log(`Reset password for ${user.email}`);
    }

    console.log('All passwords reset successfully.');
    process.exit(0);
  } catch (error) {
    console.error('Error resetting passwords:', error);
    process.exit(1);
  }
};

resetPasswords();
