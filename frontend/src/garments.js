// Starting fields for each garment. A saved record keeps its own copy of the labels,
// so changing this list never changes measurements that were already taken.
export const GARMENTS = [
  {
    key: 'blouse',
    label: 'Blouse',
    fields: [
      'Length',
      'Shoulder',
      'Bust',
      'Upper Bust',
      'Waist',
      'Armhole',
      'Sleeve Length',
      'Sleeve Round',
      'Front Neck',
      'Back Neck',
    ],
  },
  {
    key: 'kurti',
    label: 'Kurti',
    fields: ['Length', 'Shoulder', 'Bust', 'Waist', 'Hip', 'Armhole', 'Sleeve Length', 'Neck Depth'],
  },
  {
    key: 'salwar',
    label: 'Salwar / Pant',
    fields: ['Waist', 'Hip', 'Thigh', 'Knee', 'Length', 'Inseam', 'Bottom'],
  },
  { key: 'custom', label: 'Custom', fields: [] },
]

export const UNITS = [
  { value: 'in', label: 'Inches' },
  { value: 'cm', label: 'Centimetres' },
]

export const MAX_VALUES = 40

export function garmentFields(key) {
  return GARMENTS.find((g) => g.key === key)?.fields ?? []
}
