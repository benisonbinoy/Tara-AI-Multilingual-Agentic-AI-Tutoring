const User = require('../model/User');

// @desc    Create or update user from Clerk webhook
const createOrUpdateUser = async (req, res, userData) => {
    try {
        const { id: clerkId, email_addresses, first_name, last_name } = userData;
        
        if (!clerkId || !email_addresses || email_addresses.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user data received'
            });
        }

        const primaryEmail = email_addresses.find(email => email.id === userData.primary_email_address_id);
        const email = primaryEmail ? primaryEmail.email_address : email_addresses[0].email_address;
        
        const name = `${first_name || ''} ${last_name || ''}`.trim() || 'Unknown User';

        // Check if user already exists
        let user = await User.findByClerkId(clerkId);
        
        if (user) {
            // Update existing user
            user.name = name;
            user.email = email.toLowerCase();
            await user.save();
            
            console.log(`Updated user: ${email}`);
            return res.status(200).json({
                success: true,
                message: 'User updated successfully',
                data: user.getBasicInfo()
            });
        } else {
            // Create new user
            const newUser = new User({
                clerkId,
                name,
                email: email.toLowerCase(),
                dataUsage: true // Default to true for Clerk users
            });

            const savedUser = await newUser.save();
            
            console.log(`Created new user: ${email}`);
            return res.status(201).json({
                success: true,
                message: 'User created successfully',
                data: savedUser.getBasicInfo()
            });
        }
    } catch (error) {
        console.error('Error in createOrUpdateUser webhook:', error);
        
        if (error.code === 11000) {
            // Email already exists, try to update existing user with Clerk ID
            try {
                const email = userData.email_addresses[0].email_address;
                const user = await User.findOne({ email: email.toLowerCase() });
                if (user && !user.clerkId) {
                    user.clerkId = userData.id;
                    await user.save();
                    console.log(`Linked existing user to Clerk: ${email}`);
                    return res.status(200).json({
                        success: true,
                        message: 'User linked to Clerk successfully',
                        data: user.getBasicInfo()
                    });
                }
            } catch (linkError) {
                console.error('Error linking user to Clerk:', linkError);
            }
        }
        
        return res.status(500).json({
            success: false,
            message: 'Error processing user webhook',
            error: error.message
        });
    }
};

// @desc    Delete user from Clerk webhook
const deleteUser = async (req, res, userData) => {
    try {
        const { id: clerkId } = userData;
        
        if (!clerkId) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user data received'
            });
        }

        // Soft delete - keep user data but remove Clerk ID
        const user = await User.findByClerkId(clerkId);
        if (user) {
            user.clerkId = undefined;
            await user.save();
            console.log(`Soft deleted user with Clerk ID: ${clerkId}`);
        }

        return res.status(200).json({
            success: true,
            message: 'User deletion processed successfully'
        });
    } catch (error) {
        console.error('Error in deleteUser webhook:', error);
        return res.status(500).json({
            success: false,
            message: 'Error processing user deletion webhook',
            error: error.message
        });
    }
};

module.exports = {
    createOrUpdateUser,
    deleteUser
};