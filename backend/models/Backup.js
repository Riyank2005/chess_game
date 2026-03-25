import mongoose from 'mongoose';

const backupSchema = mongoose.Schema({
    filename: {
        type: String,
        required: true
    },
    path: {
        type: String,
        required: true
    },
    size: {
        type: Number,
        default: 0
    },
    includes: {
        type: [String],
        enum: ['users', 'games', 'settings', 'notifications', 'auditLogs'],
        default: ['users', 'games', 'settings']
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin'
    },
    status: {
        type: String,
        enum: ['PENDING', 'SUCCESS', 'FAILED'],
        default: 'SUCCESS'
    }
}, {
    timestamps: true
});

const Backup = mongoose.model('Backup', backupSchema);
export default Backup;
