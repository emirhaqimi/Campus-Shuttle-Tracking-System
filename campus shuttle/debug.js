// debug.js - Check your database data
const mongoose = require('mongoose');
const User = require('./models/User');
const Route = require('./models/Route');
const Booking = require('./models/Booking');

const MONGODB_URI = "mongodb://localhost:27017/mmu_shuttle";

async function debugDatabase() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('✅ Connected to MongoDB\n');
        
        // 1. Check ALL drivers
        console.log('📋 ALL DRIVERS:');
        const drivers = await User.find({ role: 'Driver' });
        drivers.forEach(driver => {
            console.log(`  - ${driver.userId}: ${driver.fullName}`);
        });
        
        // 2. Check ALL routes
        console.log('\n🚌 ALL ROUTES:');
        const routes = await Route.find({});
        routes.forEach(route => {
            console.log(`  - ${route.routeId}: ${route.from} → ${route.to}`);
            console.log(`    Driver: ${route.driverAssigned || 'None'} | Status: ${route.currentStatus || 'Scheduled'}`);
            console.log(`    Time: ${route.departureTime}`);
        });
        
        // 3. Check routes assigned to specific driver
        console.log('\n🔍 CHECKING DRIVER ASSIGNMENTS:');
        const testDriverId = drivers.length > 0 ? drivers[0].userId : 'NO_DRIVERS';
        console.log(`Testing with driver: ${testDriverId}`);
        
        const driverRoutes = await Route.find({ driverAssigned: testDriverId });
        console.log(`Routes assigned to ${testDriverId}: ${driverRoutes.length}`);
        
        driverRoutes.forEach(route => {
            console.log(`  - ${route.routeId} (${route.currentStatus})`);
        });
        
        // 4. Check for available routes (no driver assigned)
        const availableRoutes = await Route.find({ 
            driverAssigned: { $exists: false } 
        });
        console.log(`\n🎯 Available routes (no driver): ${availableRoutes.length}`);
        
        // 5. Check driver's next route query
        const nextRoute = await Route.findOne({
            driverAssigned: testDriverId,
            currentStatus: 'Scheduled'
        }).sort({ departureTime: 1 });
        
        console.log(`\n🔮 Next scheduled route for ${testDriverId}:`, nextRoute ? nextRoute.routeId : 'NONE');
        
        await mongoose.disconnect();
        console.log('\n✅ Debug complete!');
        
    } catch (error) {
        console.error('❌ Debug error:', error);
    }
}

debugDatabase();