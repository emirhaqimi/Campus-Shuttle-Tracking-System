const mongoose = require('mongoose');

const routeSchema = new mongoose.Schema({
    routeId: { 
        type: String, 
        unique: true, 
        required: true 
    },
    from: { 
        type: String, 
        required: true 
    },
    to: { 
        type: String, 
        required: true 
    },
    departureTime: { 
        type: String, 
        required: true 
    },
    driverAssigned: { 
        type: String, 
        default: 'Unassigned' 
    },
    
    // UPDATED: Seat Limit Feature (1 - 24)
    capacity: {
        type: Number,
        default: 24, // Default to max
        min: 1,      // Minimum 1 seat
        max: 24      // Maximum 24 seats
    },

    // EXISTING STATUS TRACKING FIELDS
    currentStatus: {
        type: String,
        enum: ['Scheduled', 'Journey Started', 'On-going', 'Delayed', 'Cancelled', 'Completed'],
        default: 'Scheduled'
    },
    actualStartTime: { 
        type: Date 
    },
    actualEndTime: { 
        type: Date 
    },
    lastStatusUpdate: { 
        type: Date, 
        default: Date.now 
    }
});

module.exports = mongoose.model('Route', routeSchema);