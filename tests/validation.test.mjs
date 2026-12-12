// The checks that tidy form input before it is saved (src/utils/validation.js).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanCustomer, cleanRecord, cleanShop, cleanValues } from '../src/utils/validation.js'

const FORM = {
  garment_type: 'blouse',
  unit: 'in',
  measurement_date: '2026-12-01',
  notes: '  Deep back neck  ',
  values: [
    { label: 'Length', value: '14.5' },
    { label: 'Shoulder', value: 14 },
    { label: ' Upper Bust ', value: '' },
    { label: 'Hip', value: '101,6' },
    { label: 'Dart point', value: '9.125' },
    { label: '', value: '' },
  ],
}

test('a customer is trimmed and phone numbers lose their spaces and dashes', () => {
  assert.deepEqual(cleanCustomer({ name: '  Priya Sharma ', phone: '+91 98765-43210', alternate_phone: '(020) 2567.1234', address: ' Pune ', notes: '' }), {
    name: 'Priya Sharma',
    phone: '+919876543210',
    alternate_phone: '02025671234',
    address: 'Pune',
    notes: null,
  })
})

test('a customer needs a name and a real phone number', () => {
  assert.throws(() => cleanCustomer({ name: '  ', phone: '9876543210' }), /Customer name is required/)
  assert.throws(() => cleanCustomer({ name: 'Priya' }), /Mobile number is required/)
  assert.throws(() => cleanCustomer({ name: 'Priya', phone: '12345' }), /7 to 15 digits/)
  assert.throws(() => cleanCustomer({ name: 'Priya', phone: '98765abcde' }), /7 to 15 digits/)
  assert.throws(() => cleanCustomer({ name: 'Priya', phone: '9876543210', alternate_phone: 'nope' }), /Alternate number/)
  assert.throws(() => cleanCustomer({ name: 'P'.repeat(121), phone: '9876543210' }), /120 characters/)
})

test('a measurement form becomes a row with a self-contained snapshot', () => {
  assert.deepEqual(cleanRecord(FORM), {
    garment_type: 'blouse',
    measurement_date: '2026-12-01',
    notes: 'Deep back neck',
    measurements: {
      garment_name: 'Blouse',
      unit: 'in',
      values: [
        { label: 'Length', value: 14.5 },
        { label: 'Shoulder', value: 14 },
        { label: 'Upper Bust', value: null },
        { label: 'Hip', value: 101.6 },
        { label: 'Dart point', value: 9.125 },
      ],
    },
  })
})

test('only a custom garment takes its name from the user', () => {
  const named = (changes) => cleanRecord({ ...FORM, ...changes }).measurements.garment_name
  assert.equal(named({ garment_name: 'Something else' }), 'Blouse')
  assert.equal(named({ garment_type: 'salwar' }), 'Salwar / Pant')
  assert.equal(named({ garment_type: 'custom', garment_name: ' Lehenga ' }), 'Lehenga')
  assert.equal(named({ garment_type: 'custom', garment_name: '  ' }), 'Custom')
})

test('bad measurement forms are refused with a clear message', () => {
  const refuses = (changes, message) => assert.throws(() => cleanRecord({ ...FORM, ...changes }), message)
  refuses({ garment_type: 'saree' }, /Choose a garment type/)
  refuses({ unit: 'mm' }, /Unit must be in or cm/)
  refuses({ measurement_date: '12/01/2026' }, /date is not valid/)
  refuses({ measurement_date: '' }, /date is not valid/)
  refuses({ values: [] }, /at least one measurement/)
  refuses({ values: 'x' }, /must be a list/)
  refuses({ values: [{ label: 'Bust', value: '' }] }, /at least one measurement/)
  refuses({ values: [{ label: 'Bust', value: 'abc' }] }, /Bust must be a number/)
  refuses({ values: [{ label: 'Bust', value: -1 }] }, /Bust must be a number/)
  refuses({ values: [{ label: 'Bust', value: 1000 }] }, /between 0 and 999/)
  refuses({ values: [{ label: 'Bust', value: true }] }, /must be a number/)
  refuses({ values: [{ label: '', value: 34 }] }, /Give every measurement a name/)
  refuses({ values: [{ label: 'Bust', value: 34 }, { label: 'bust', value: 35 }] }, /listed twice/)
  refuses({ values: Array.from({ length: 41 }, (_, i) => ({ label: `M${i}`, value: 1 })) }, /at most 40/)
})

test('fractions are saved with the number and the fraction as entered', () => {
  assert.deepEqual(
    cleanValues([
      { label: 'Length', value: '14 1/2' },
      { label: 'Bust', value: '34⅓' },
      { label: 'Waist', value: '28.25' },
      { label: 'Hip', value: '' },
    ]),
    [
      { label: 'Length', value: 14.5, fraction: '1/2' },
      { label: 'Bust', value: 34.333, fraction: '1/3' },
      { label: 'Waist', value: 28.25 },
      { label: 'Hip', value: null },
    ],
  )
  assert.throws(() => cleanValues([{ label: 'Bust', value: '34 3/2' }]), /Bust must be a number, like 14.5 or 14 1\/2/)
  assert.throws(() => cleanValues([{ label: 'Bust', value: '1000 1/2' }]), /between 0 and 999/)
  assert.throws(() => cleanValues([{ label: '', value: '1/2' }]), /Give every measurement a name/)
})

test('values keep three decimals, so an eighth of an inch is exact', () => {
  assert.deepEqual(cleanValues([{ label: 'A', value: '14.125' }, { label: 'B', value: 0 }, { label: 'C', value: '999.9999' }].slice(0, 2)), [
    { label: 'A', value: 14.125 },
    { label: 'B', value: 0 },
  ])
  assert.equal(cleanValues([{ label: 'A', value: '14.12549' }])[0].value, 14.125)
})

test('shop settings accept a small PNG or JPG logo only', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo='
  assert.deepEqual(cleanShop({ shop_name: ' Asha Boutique ', phone: '020 2567 1234', address: '', logo_url: png, default_unit: 'cm' }), {
    shop_name: 'Asha Boutique',
    phone: '02025671234',
    address: null,
    logo_url: png,
    default_unit: 'cm',
  })
  assert.equal(cleanShop({ default_unit: 'in' }).shop_name, '')
  assert.equal(cleanShop({ default_unit: 'in', logo_url: '' }).logo_url, null)
  assert.throws(() => cleanShop({ default_unit: 'ft' }), /Unit must be in or cm/)
  assert.throws(() => cleanShop({ default_unit: 'in', logo_url: 'data:image/svg+xml;base64,AAAA' }), /PNG or JPG/)
  assert.throws(() => cleanShop({ default_unit: 'in', logo_url: 'data:image/png;base64,' + 'A'.repeat(400001) }), /too large/)
  assert.throws(() => cleanShop({ default_unit: 'in', phone: 'abc' }), /Phone must be 7 to 15 digits/)
})
