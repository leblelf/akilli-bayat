import mongoose from 'mongoose';
const ref = (model, required = true) => ({ type: mongoose.Schema.Types.ObjectId, ref: model, required });
const options = { timestamps: true };
// Capacity and reservations live in ONE document: booking is an atomic conditional
// update even on the standalone MongoDB used by the local demonstration.
const reservation = new mongoose.Schema({
  citizen: ref('User'), code: { type: String, required: true },
  state: { type: String, enum: ['booked', 'cancelled', 'attended'], default: 'booked' },
  bookedAt: { type: Date, default: Date.now }, cancelledAt: Date, attendedAt: Date,
});
const slot = new mongoose.Schema({
  kind: { type: String, enum: ['appointment', 'event'], required: true },
  title: { type: String, required: true, maxlength: 160 },
  department: ref('Department'), staff: ref('User', false), content: ref('ContentItem', false),
  startAt: { type: Date, required: true, index: true }, endAt: { type: Date, required: true },
  capacity: { type: Number, min: 1, max: 500, required: true },
  active: { type: Boolean, default: true }, demo: { type: Boolean, default: false },
  reservations: { type: [reservation], default: [] }, createdBy: ref('User'),
}, options);
slot.index({ department: 1, staff: 1, kind: 1, startAt: 1 }, { unique: true });
slot.index({ 'reservations.citizen': 1, startAt: -1 });
export const BookingSlot = mongoose.model('BookingSlot', slot);
const claim = new mongoose.Schema({ citizen: ref('User'), startAt: Date, slot: ref('BookingSlot'), code: String });
claim.index({ citizen: 1, startAt: 1 }, { unique: true });
export const BookingClaim = mongoose.model('BookingClaim', claim);
const policy = new mongoose.Schema({
  department: { ...ref('Department'), unique: true },
  weekdays: { type: [Number], default: [1, 2, 3, 4, 5] },
  opens: { type: String, default: '09:00' }, closes: { type: String, default: '17:00' },
  closedDates: { type: [String], default: [] }, unavailableStaff: { type: [mongoose.Schema.Types.ObjectId], default: [] },
}, options);
export const BookingPolicy = mongoose.model('BookingPolicy', policy);
export const CitizenVerification = mongoose.model('CitizenVerification', new mongoose.Schema({
  _id: String, citizen: ref('User'), channel: { type: String, enum: ['email', 'sms'] },
  destinationHash: String, codeHash: { type: String, select: false },
  attempts: { type: Number, default: 0 }, usedAt: Date,
  provider: { type: String, enum: ['demo', 'smtp'] },
  expiresAt: { type: Date, expires: 0 },
}, options));
export const CitizenDelivery = mongoose.model('CitizenDelivery', new mongoose.Schema({
  citizen: ref('User'), channel: { type: String, enum: ['inApp', 'email', 'sms', 'push'], default: 'inApp' },
  title: { type: String, maxlength: 160 }, message: { type: String, maxlength: 4000 },
  status: { type: String, enum: ['queued', 'processing', 'submitted', 'delivered', 'demo', 'blocked', 'failed'], default: 'queued' },
  provider: String, attempts: { type: Number, default: 0 }, error: String, readAt: Date,
  scheduledAt: { type: Date, default: Date.now }, eventKey: { type: String, unique: true, sparse: true },
  lease: { type: String, select: false }, leaseUntil: Date, submittedAt: Date,
}, options));
export const PrivacyTicket = mongoose.model('PrivacyTicket', new mongoose.Schema({
  citizen: ref('User'), kind: { type: String, enum: ['access', 'correction', 'deletion', 'closure'], required: true },
  explanation: { type: String, required: true, maxlength: 2000 },
  status: { type: String, enum: ['received', 'reviewing', 'completed', 'rejected'], default: 'received' },
  response: { type: String, maxlength: 4000 }, answeredBy: ref('User', false), answeredAt: Date,
}, options));
export const DemoPayment = mongoose.model('DemoPayment', new mongoose.Schema({
  citizen: ref('User'), reference: { type: String, unique: true, required: true },
  label: String, amount: { type: Number, min: 0 }, currency: { type: String, default: 'TRY' },
  status: { type: String, enum: ['due', 'paid'], default: 'due' }, paidAt: Date,
  demo: { type: Boolean, default: true, immutable: true },
}, options));
