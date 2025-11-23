
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/?directConnection=true&serverSelectionTimeoutMS=2000&appName=mongosh+2.5.9")
.then(() => console.log('✅ MongoDB Connected'))
.catch(err => console.error('❌ MongoDB Connection Error:', err));



// User Schema
const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['patient', 'clinician', 'volunteer', 'admin'], required: true },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    phone: String,
    address: String,
    dateOfBirth: Date,
    isActive: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

// Patient Schema
const patientSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    medicalHistory: [String],
    emergencyContacts: [{
        name: String,
        relationship: String,
        phone: String
    }],
    assignedClinician: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignedVolunteers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    devices: [String],
    enrollmentDate: { type: Date, default: Date.now }
});

const Patient = mongoose.model('Patient', patientSchema);

// Vital Signs Schema
const vitalSignsSchema = new mongoose.Schema({
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    bloodPressure: {
        systolic: { type: Number, required: true },
        diastolic: { type: Number, required: true }
    },
    heartRate: { type: Number, required: true },
    glucoseLevel: Number,
    temperature: Number,
    recordedAt: { type: Date, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    notes: String,
    isAbnormal: { type: Boolean, default: false }
});

const VitalSigns = mongoose.model('VitalSigns', vitalSignsSchema);

// Appointment Schema
const appointmentSchema = new mongoose.Schema({
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    clinicianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    volunteerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    scheduledDate: { type: Date, required: true },
    duration: { type: Number, default: 30 }, // in minutes
    type: { type: String, required: true },
    status: { type: String, enum: ['scheduled', 'completed', 'cancelled', 'no-show'], default: 'scheduled' },
    notes: String,
    createdAt: { type: Date, default: Date.now }
});

const Appointment = mongoose.model('Appointment', appointmentSchema);

// Medication Schema
const medicationSchema = new mongoose.Schema({
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    dosage: { type: String, required: true },
    frequency: { type: String, required: true },
    startDate: { type: Date, required: true },
    endDate: Date,
    prescribedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    instructions: String,
    adherenceLog: [{
        date: Date,
        taken: Boolean
    }]
});

const Medication = mongoose.model('Medication', medicationSchema);

// Alert Schema
const alertSchema = new mongoose.Schema({
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['vital-signs', 'medication', 'emergency', 'appointment'], required: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});

const Alert = mongoose.model('Alert', alertSchema);


// Authentication Middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: 'Access token required' });
    }

    jwt.verify(token, process.env.JWT_SECRET || 'koech21', (err, user) => {
        if (err) {
            return res.status(403).json({ message: 'Invalid or expired token' });
        }
        req.user = user;
        next();
    });
};

// Role-based Authorization Middleware
const authorizeRole = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Access denied' });
        }
        next();
    };
};



// Register User
app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password, role, firstName, lastName, phone, address, dateOfBirth } = req.body;

        // Check if user exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user
        const user = new User({
            email,
            password: hashedPassword,
            role,
            firstName,
            lastName,
            phone,
            address,
            dateOfBirth
        });

        await user.save();

        // If patient, create patient record
        if (role === 'patient') {
            const patient = new Patient({
                userId: user._id
            });
            await patient.save();
        }

        res.status(201).json({ message: 'User registered successfully', userId: user._id });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Find user
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // Check password
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // Check if user is active
        if (!user.isActive) {
            return res.status(403).json({ message: 'Account is deactivated' });
        }

        // Generate JWT
        const token = jwt.sign(
            { 
                id: user._id, 
                email: user.email, 
                role: user.role 
            },
            process.env.JWT_SECRET || 'koech21',
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: {
                id: user._id,
                email: user.email,
                role: user.role,
                firstName: user.firstName,
                lastName: user.lastName
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});



// Get all users (Admin only)
app.get('/api/users', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        const users = await User.find({}, '-password');
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get patients (Clinician/Admin)
app.get('/api/users/patients', authenticateToken, authorizeRole('clinician', 'admin'), async (req, res) => {
    try {
        const patients = await User.find({ role: 'patient' }, '-password');
        res.json(patients);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get user by ID
app.get('/api/users/:id', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.params.id, '-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(user);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Update user
app.put('/api/users/:id', authenticateToken, async (req, res) => {
    try {
        const { firstName, lastName, phone, address } = req.body;
        
        const user = await User.findByIdAndUpdate(
            req.params.id,
            { firstName, lastName, phone, address },
            { new: true }
        ).select('-password');

        res.json(user);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Delete user (Admin only)
app.delete('/api/users/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        await User.findByIdAndDelete(req.params.id);
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});



// Add vital signs
app.post('/api/vitals', authenticateToken, async (req, res) => {
    try {
        const { bloodPressure, heartRate, glucoseLevel, temperature, notes } = req.body;

        // Check for abnormal values
        let isAbnormal = false;
        if (bloodPressure.systolic > 140 || bloodPressure.systolic < 90 ||
            bloodPressure.diastolic > 90 || bloodPressure.diastolic < 60 ||
            heartRate > 100 || heartRate < 60 ||
            (glucoseLevel && (glucoseLevel > 140 || glucoseLevel < 70))) {
            isAbnormal = true;
        }

        const vitalSigns = new VitalSigns({
            patientId: req.user.id,
            bloodPressure,
            heartRate,
            glucoseLevel,
            temperature,
            notes,
            recordedBy: req.user.id,
            isAbnormal
        });

        await vitalSigns.save();

        // Create alert if abnormal
        if (isAbnormal) {
            const alert = new Alert({
                patientId: req.user.id,
                type: 'vital-signs',
                severity: 'high',
                message: `Abnormal vital signs detected: BP ${bloodPressure.systolic}/${bloodPressure.diastolic}, HR ${heartRate}`
            });
            await alert.save();
        }

        res.status(201).json(vitalSigns);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get patient's vital signs
app.get('/api/vitals/my-vitals', authenticateToken, authorizeRole('patient'), async (req, res) => {
    try {
        const vitals = await VitalSigns.find({ patientId: req.user.id })
            .sort({ recordedAt: -1 })
            .limit(30);
        res.json(vitals);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get vital signs for specific patient (Clinician)
app.get('/api/vitals/patient/:patientId', authenticateToken, authorizeRole('clinician', 'admin'), async (req, res) => {
    try {
        const vitals = await VitalSigns.find({ patientId: req.params.patientId })
            .sort({ recordedAt: -1 })
            .limit(30);
        res.json(vitals);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});


// Create appointment
app.post('/api/appointments', authenticateToken, async (req, res) => {
    try {
        const { patientId, clinicianId, volunteerId, scheduledDate, duration, type, notes } = req.body;

        const appointment = new Appointment({
            patientId,
            clinicianId,
            volunteerId,
            scheduledDate,
            duration,
            type,
            notes
        });

        await appointment.save();
        res.status(201).json(appointment);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get user's appointments
app.get('/api/appointments/my-appointments', authenticateToken, async (req, res) => {
    try {
        let query = {};
        
        if (req.user.role === 'patient') {
            query.patientId = req.user.id;
        } else if (req.user.role === 'clinician') {
            query.clinicianId = req.user.id;
        } else if (req.user.role === 'volunteer') {
            query.volunteerId = req.user.id;
        }

        const appointments = await Appointment.find(query)
            .populate('patientId', 'firstName lastName email')
            .populate('clinicianId', 'firstName lastName')
            .populate('volunteerId', 'firstName lastName')
            .sort({ scheduledDate: 1 });

        res.json(appointments);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Update appointment
app.put('/api/appointments/:id', authenticateToken, async (req, res) => {
    try {
        const { status, notes } = req.body;
        
        const appointment = await Appointment.findByIdAndUpdate(
            req.params.id,
            { status, notes },
            { new: true }
        );

        res.json(appointment);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});


// Add medication
app.post('/api/medications', authenticateToken, authorizeRole('clinician', 'admin'), async (req, res) => {
    try {
        const { patientId, name, dosage, frequency, startDate, endDate, instructions } = req.body;

        const medication = new Medication({
            patientId,
            name,
            dosage,
            frequency,
            startDate,
            endDate,
            prescribedBy: req.user.id,
            instructions
        });

        await medication.save();
        res.status(201).json(medication);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get patient's medications
app.get('/api/medications/my-medications', authenticateToken, authorizeRole('patient'), async (req, res) => {
    try {
        const medications = await Medication.find({ patientId: req.user.id })
            .populate('prescribedBy', 'firstName lastName');
        res.json(medications);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get medications for specific patient (Clinician)
app.get('/api/medications/patient/:patientId', authenticateToken, authorizeRole('clinician', 'admin'), async (req, res) => {
    try {
        const medications = await Medication.find({ patientId: req.params.patientId })
            .populate('prescribedBy', 'firstName lastName');
        res.json(medications);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Mark medication as taken
app.post('/api/medications/:id/taken', authenticateToken, async (req, res) => {
    try {
        const medication = await Medication.findById(req.params.id);
        
        medication.adherenceLog.push({
            date: new Date(),
            taken: true
        });

        await medication.save();
        res.json({ message: 'Medication marked as taken' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});



// Get alerts
app.get('/api/alerts', authenticateToken, async (req, res) => {
    try {
        let query = {};
        
        if (req.user.role === 'patient') {
            query.patientId = req.user.id;
        }

        const alerts = await Alert.find(query)
            .populate('patientId', 'firstName lastName')
            .sort({ createdAt: -1 })
            .limit(50);

        res.json(alerts);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Mark alert as read
app.put('/api/alerts/:id/read', authenticateToken, async (req, res) => {
    try {
        const alert = await Alert.findByIdAndUpdate(
            req.params.id,
            { isRead: true },
            { new: true }
        );

        res.json(alert);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});



// Trigger emergency alert
app.post('/api/emergency', authenticateToken, authorizeRole('patient'), async (req, res) => {
    try {
        const alert = new Alert({
            patientId: req.user.id,
            type: 'emergency',
            severity: 'critical',
            message: 'EMERGENCY: Patient has triggered the LifeLine emergency button'
        });

        await alert.save();

        // Here you would typically send SMS/email notifications to clinicians and emergency contacts
        
        res.json({ message: 'Emergency alert sent successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ========== DASHBOARD STATS ROUTES ==========

// Get dashboard statistics
app.get('/api/stats', authenticateToken, async (req, res) => {
    try {
        const stats = {};

        if (req.user.role === 'admin') {
            stats.totalUsers = await User.countDocuments();
            stats.totalPatients = await User.countDocuments({ role: 'patient' });
            stats.totalClinicians = await User.countDocuments({ role: 'clinician' });
            stats.totalVolunteers = await User.countDocuments({ role: 'volunteer' });
            stats.totalAppointments = await Appointment.countDocuments();
            stats.activeAlerts = await Alert.countDocuments({ isRead: false });
        } else if (req.user.role === 'clinician') {
            stats.totalPatients = await Patient.countDocuments({ assignedClinician: req.user.id });
            stats.todayAppointments = await Appointment.countDocuments({
                clinicianId: req.user.id,
                scheduledDate: {
                    $gte: new Date().setHours(0, 0, 0, 0),
                    $lt: new Date().setHours(23, 59, 59, 999)
                }
            });
            stats.activeAlerts = await Alert.countDocuments({ isRead: false });
        }

        res.json(stats);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ==================== ERROR HANDLING ====================

app.use((req, res) => {
    res.status(404).json({ message: 'Route not found' });
});

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ message: 'Something went wrong!', error: err.message });
});

// ==================== START SERVER ====================

const PORT = process.env.PORT || 4549;

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📍 API URL: http://localhost:${PORT}/api`);
});
///aaddd kfnjj /////.