// models/Incident.js
const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
    incidentId: {
        type: String,
        unique: true,
        required: true
    },
    driverId: {
        type: String
    },
    reporterId: {
        type: String
    },
    reporterRole: {
        type: String
    },
    routeId: {
        type: String
    },
    type: {
        type: String,
        enum: ['Delay', 'Full', 'Mechanical', 'Behavior', 'Breakdown', 'Accident', 'Overcrowding', 'Safety Concern', 'Weather Issue', 'Other'],
        default: 'Other'
    },
    severity: {
        type: String,
        enum: ['Low', 'Medium', 'High', 'Critical'],
        default: 'Medium'
    },
    description: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'under_review', 'approved', 'rejected', 'resolved'],
        default: 'pending'
    },
    coordinatorNotes: {
        type: String
    },
    reportedAt: {
        type: Date,
        default: Date.now
    },
    reviewedAt: {
        type: Date
    },
    resolvedAt: {
        type: Date
    }
});

module.exports = mongoose.model('Incident', incidentSchema);
