const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const bcrypt = require('bcrypt');

dotenv.config();

const seedUsers = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB Connected...');

        const users = [
            {
                firstName: 'Super',
                lastName: 'Admin',
                email: 'superadmin@example.com',
                passwordHash: 'password123',
                role: 'Super Admin',
                isVerified: true
            },
            {
                firstName: 'Admin',
                lastName: 'User',
                email: 'admin@example.com',
                passwordHash: 'password123',
                role: 'Admin',
                isVerified: true
            }
        ];

        for (const user of users) {
            const userExists = await User.findOne({ email: user.email });
            if (userExists) {
                console.log(`User ${user.email} already exists`);
                continue;
            }

            // Manually create user to trigger pre-save hook for password hashing
            const newUser = new User(user);
            await newUser.save();
            console.log(`Created user: ${user.email}`);
        }

        console.log('Seeding complete');
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

seedUsers();
