const cron = require('node-cron');
const moment = require('moment');
const { Op } = require('sequelize');
const { RenewalPlan, Asset, HOAssets, NewUser, ServerPlan } = require('../models');
const { sendEmail } = require('../utils/emailService');

const checkExpirations = async () => {
    console.log('⏰ Running renewal and server expiration check...');

    try {
        const today = moment().format('YYYY-MM-DD');
        const tomorrow = moment().add(1, 'days').format('YYYY-MM-DD');
        const dayAfterTomorrow = moment().add(2, 'days').format('YYYY-MM-DD');

        // 1. Check Renewal Plans
        const expiringRenewalPlans = await RenewalPlan.findAll({
            where: {
                expire_date: {
                    [Op.in]: [today, tomorrow, dayAfterTomorrow]
                }
            },
            include: [
                {
                    model: Asset,
                    as: 'asset',
                    include: [{
                        model: NewUser,
                        as: 'assignedUser',
                        attributes: ['id', 'firstName', 'lastName', 'email']
                    }]
                },
                {
                    model: HOAssets,
                    as: 'hoAsset',
                    include: [{
                        model: NewUser,
                        as: 'assignedUser',
                        attributes: ['id', 'firstName', 'lastName', 'email']
                    }]
                }
            ]
        });

        console.log(`🔍 Found ${expiringRenewalPlans.length} renewal plans expiring soon.`);

        for (const plan of expiringRenewalPlans) {
            const user = plan.asset?.assignedUser || plan.hoAsset?.assignedUser;
            if (user && user.email) {
                const daysRemaining = moment(plan.expire_date).diff(moment(today), 'days');
                let dayText = daysRemaining === 0 ? 'today' : (daysRemaining === 1 ? 'in 1 day (tomorrow)' : 'in 2 days');
                const subject = `Renewal Alert: Your ${plan.device_type} plan is expiring ${dayText}`;
                const assetDetails = plan.asset ? plan.asset.assets_code : plan.hoAsset.assets_code;
                const deviceInfo = plan.category?.toLowerCase().includes('sim') ? `Mobile Number: ${plan.phone_no}` : `Device Code: ${assetDetails}`;

                const html = `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                        <h2 style="color: #1e293b; border-bottom: 2px solid #ef4444; padding-bottom: 10px;">Renewal Action Required</h2>
                        <p>Hello ${user.firstName} ${user.lastName},</p>
                        <p>This is an automated reminder that your renewal plan for the following device is set to expire <strong>${dayText}</strong>.</p>
                        <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin: 20px 0;">
                            <p style="margin: 5px 0;"><strong>Device Type:</strong> ${plan.device_type}</p>
                            <p style="margin: 5px 0;"><strong>${deviceInfo}</strong></p>
                            <p style="margin: 5px 0;"><strong>Plan Name:</strong> ${plan.plan_name}</p>
                            <p style="margin: 5px 0;"><strong>Expiration Date:</strong> ${moment(plan.expire_date).format('DD MMM YYYY')}</p>
                        </div>
                        <p>Please take the necessary steps to renew the plan.</p>
                    </div>
                `;

                try {
                    await sendEmail({ to: user.email, subject, html });
                    console.log(`✅ Renewal email sent to ${user.email}`);
                } catch (e) {
                    console.error(`❌ Failed to send renewal email:`, e.message);
                }
            }
        }

        // 2. Check Server Plans
        const expiringServerPlans = await ServerPlan.findAll({
            where: {
                expire_date: {
                    [Op.in]: [today, tomorrow, dayAfterTomorrow]
                }
            }
        });

        if (expiringServerPlans.length > 0) {
            console.log(`🔍 Found ${expiringServerPlans.length} server plans expiring soon.`);
            
            // Get all Admins and CEOs to notify
            const admins = await NewUser.findAll({
                where: {
                    role: { [Op.in]: ['ADMIN', 'CEO'] },
                    isActive: true
                },
                attributes: ['email', 'firstName', 'lastName']
            });

            for (const plan of expiringServerPlans) {
                const daysRemaining = moment(plan.expire_date).diff(moment(today), 'days');
                let dayText = daysRemaining === 0 ? 'today' : (daysRemaining === 1 ? 'in 1 day (tomorrow)' : 'in 2 days');
                const subject = `Server Alert: ${plan.hosting_server_name} is expiring ${dayText}`;

                const html = `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                        <h2 style="color: #1e293b; border-bottom: 2px solid #ef4444; padding-bottom: 10px;">Server Plan Expiry Alert</h2>
                        <p>Hello,</p>
                        <p>This is an automated reminder that the following hosting server plan is set to expire <strong>${dayText}</strong>.</p>
                        <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin: 20px 0;">
                            <p style="margin: 5px 0;"><strong>Hosting Server:</strong> ${plan.hosting_server_name}</p>
                            <p style="margin: 5px 0;"><strong>Plan:</strong> ${plan.server_plan}</p>
                            <p style="margin: 5px 0;"><strong>Expiration Date:</strong> ${moment(plan.expire_date).format('DD MMM YYYY')}</p>
                            <p style="margin: 5px 0;"><strong>Plan Amount:</strong> ${plan.plan_amount}</p>
                        </div>
                        <p>Please take necessary action to ensure server availability.</p>
                    </div>
                `;

                for (const admin of admins) {
                    try {
                        await sendEmail({ to: admin.email, subject, html });
                        console.log(`✅ Server email sent to ${admin.email}`);
                    } catch (e) {
                        console.error(`❌ Failed to send server email to ${admin.email}:`, e.message);
                    }
                }
            }
        }

    } catch (err) {
        console.error('❌ Error in expiration check cron:', err);
    }
};

// Map cron pattern: 'minute hour dayOfMonth month dayOfWeek'
// Running at 00:00 every day
const initCron = () => {
    cron.schedule('0 0 * * *', () => {
        checkExpirations();
    });
    console.log('🚀 Dashboard Expiry Cron initialized (Runs daily at midnight)');
};

module.exports = { initCron, checkExpirations };
