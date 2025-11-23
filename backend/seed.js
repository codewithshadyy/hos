
// seed.js - Database Seeder Script
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Connect to MongoDB


mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/?directConnection=true&serverSelectionTimeoutMS=2000&appName=mongosh+2.5.9')
.then(() => console.log('✅ MongoDB Connected'))
.catch(err => console.error('❌ MongoDB Connection Error:', err));

// Import Models (same as in server.js)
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

const appointmentSchema = new mongoose.Schema({
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    clinicianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    volunteerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    scheduledDate: { type: Date, required: true },
    duration: { type: Number, default: 30 },
    type: { type: String, required: true },
    status: { type: String, enum: ['scheduled', 'completed', 'cancelled', 'no-show'], default: 'scheduled' },
    notes: String,
    createdAt: { type: Date, default: Date.now }
});

const Appointment = mongoose.model('Appointment', appointmentSchema);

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

// Seed Data
async function seedDatabase() {
    try {
        console.log('🌱 Starting database seeding...');

        // Clear existing data
        await User.deleteMany({});
        await Patient.deleteMany({});
        await VitalSigns.deleteMany({});
        await Appointment.deleteMany({});
        await Medication.deleteMany({});
        console.log('✅ Cleared existing data');

        // Hash password
        const hashedPassword = await bcrypt.hash('inga10', 10);

        // Create Admin
        const admin = await User.create({
            email: 'inga@gmail.com',
            password: hashedPassword,
            role: 'admin',
            firstName: 'inga',
            lastName: 'ogutu',
            phone: '+1234567890',
            address: '123 Admin Street, City, State'
        });
        console.log('✅ Admin user created');

        // Create Clinicians
        const clinician1 = await User.create({
            email: 'koech@gmail.com',
            password: hashedPassword,
            role: 'clinician',
            firstName: 'koechiiii',
            lastName: 'kijana',
            phone: '+1234567891',
            address: '456 Medical Plaza, City, State'
        });

        const clinician2 = await User.create({
            email: 'shadie@gmail.com',
            password: hashedPassword,
            role: 'clinician',
            firstName: 'shadie',
            lastName: 'koech',
            phone: '+1234567892',
            address: '789 Healthcare Blvd, City, State'
        });
        console.log('✅ Clinician users created');

        // Create Volunteers
        const volunteer1 = await User.create({
            email: 'ogutu@gmail.com',
            password: hashedPassword,
            role: 'volunteer',
            firstName: 'Mike',
            lastName: 'Wilson',
            phone: '+1234567893',
            address: '321 Volunteer Ave, City, State'
        });

        const volunteer2 = await User.create({
            email: 'atieno@gmail.com',
            password: hashedPassword,
            role: 'volunteer',
            firstName: 'Atieno',
            lastName: 'inga',
            phone: '+1234567894',
            address: '654 Helper Street, City, State'
        });
        console.log('✅ Volunteer users created');

        // Create Patients
        const patient1 = await User.create({
            email: 'layla@gmail.com',
            password: hashedPassword,
            role: 'patient',
            firstName: 'layla',
            lastName: 'chebet',
            phone: '+1234567895',
            address: '111 Patient Road, City, State',
            dateOfBirth: new Date('1955-05-15')
        });

        const patient2 = await User.create({
            email: 'coredy@gmail.com',
            password: hashedPassword,
            role: 'patient',
            firstName: 'coredy',
            lastName: 'cherono',
            phone: '+1234567896',
            address: '222 Care Lane, City, State',
            dateOfBirth: new Date('1953-08-20')
        });

        const patient3 = await User.create({
            email: 'lucky@gmail.com',
            password: hashedPassword,
            role: 'patient',
            firstName: 'lucky',
            lastName: 'baraka',
            phone: '+1234567897',
            address: '333 Health Street, City, State',
            dateOfBirth: new Date('1960-03-10')
        });
        console.log('✅ Patient users created');

        // Create Patient Records
        const patientRecord1 = await Patient.create({
            userId: patient1._id,
            medicalHistory: ['Hypertension', 'Type 2 Diabetes'],
            emergencyContacts: [
                {
                    name: 'Mary Doe',
                    relationship: 'Spouse',
                    phone: '+1234567898'
                }
            ],
            assignedClinician: clinician1._id,
            assignedVolunteers: [volunteer1._id],
            devices: ['Blood Pressure Monitor', 'Glucose Meter']
        });

        const patientRecord2 = await Patient.create({
            userId: patient2._id,
            medicalHistory: ['Arthritis', 'High Cholesterol'],
            emergencyContacts: [
                {
                    name: 'shadrack kipkoech',
                    relationship: 'Son',
                    phone: '+1234567899'
                }
            ],
            assignedClinician: clinician1._id,
            assignedVolunteers: [volunteer2._id],
            devices: ['Blood Pressure Monitor']
        });

        const patientRecord3 = await Patient.create({
            userId: patient3._id,
            medicalHistory: ['Asthma'],
            emergencyContacts: [
                {
                    name: 'Susan Anderson',
                    relationship: 'Daughter',
                    phone: '+1234567800'
                }
            ],
            assignedClinician: clinician2._id,
            assignedVolunteers: [volunteer1._id],
            devices: ['Peak Flow Meter']
        });
        console.log('✅ Patient records created');

        // Create Vital Signs for Patient 1
        const vitalDates = [
            new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
            new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
            new Date() // today
        ];

        for (const date of vitalDates) {
            await VitalSigns.create({
                patientId: patient1._id,
                bloodPressure: {
                    systolic: 120 + Math.floor(Math.random() * 10),
                    diastolic: 80 + Math.floor(Math.random() * 5)
                },
                heartRate: 70 + Math.floor(Math.random() * 10),
                glucoseLevel: 90 + Math.floor(Math.random() * 20),
                temperature: 98.4 + (Math.random() * 0.6),
                recordedAt: date,
                recordedBy: patient1._id
            });
        }
        console.log('✅ Vital signs created for Patient 1');

        // Create Appointments
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const nextWeek = new Date(today);
        nextWeek.setDate(nextWeek.getDate() + 7);

        await Appointment.create({
            patientId: patient1._id,
            clinicianId: clinician1._id,
            scheduledDate: tomorrow,
            duration: 30,
            type: 'Check-up',
            status: 'scheduled',
            notes: 'Regular monthly check-up'
        });

        await Appointment.create({
            patientId: patient1._id,
            clinicianId: clinician1._id,
            scheduledDate: nextWeek,
            duration: 45,
            type: 'Follow-up',
            status: 'scheduled',
            notes: 'Follow-up on medication adjustments'
        });

        await Appointment.create({
            patientId: patient2._id,
            clinicianId: clinician1._id,
            volunteerId: volunteer2._id,
            scheduledDate: tomorrow,
            duration: 30,
            type: 'Home Visit',
            status: 'scheduled'
        });
        console.log('✅ Appointments created');

        // Create Medications for Patient 1
        await Medication.create({
            patientId: patient1._id,
            name: 'Lisinopril',
            dosage: '10mg',
            frequency: 'Once daily',
            startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            prescribedBy: clinician1._id,
            instructions: 'Take in the morning with food'
        });

        await Medication.create({
            patientId: patient1._id,
            name: 'Metformin',
            dosage: '500mg',
            frequency: 'Twice daily',
            startDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
            prescribedBy: clinician1._id,
            instructions: 'Take with meals'
        });

        await Medication.create({
            patientId: patient1._id,
            name: 'Aspirin',
            dosage: '81mg',
            frequency: 'Once daily',
            startDate: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
            prescribedBy: clinician1._id,
            instructions: 'Take with food to avoid stomach upset'
        });
        console.log('✅ Medications created');

        console.log('\n✅ Database seeding completed successfully!');
        console.log('\n📋 Demo Credentials:');
        console.log('   Admin:      inga@gmail.com');
        console.log('   Clinician:  shadie@gmail.com');
        console.log('   Volunteer:  atieno@gmail.com');
        console.log('   Patient:    lucky@gmail.com');
        console.log('   Password:   inga10\n');

        process.exit(0);
    } catch (error) {
        console.error('❌ Seeding error:', error);
        process.exit(1);
    }
}

// Run seeder
seedDatabase();