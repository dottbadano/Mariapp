export const DEFAULT_STUDIO_SETTINGS = {
  doctorName: 'Dott. Gian Maria Badano',
  specialty: 'Specialista Urologo',
  affiliation: 'AOM LIGURIA',
  phone: '3755348605',
  email: 'dott.badano@gmail.com',
  orderCode: 'OMGE 15162',
  footerNote:
    'Si raccomanda di conservare il presente referto e di portarlo in visione in occasione del successivo controllo specialistico o su richiesta del Medico Curante.',
  printMode: 'digital_header', // 'digital_header' | 'text_only' | 'preprinted'
  preprintedMarginsMm: { top: 38, bottom: 22 },
  useGmbLogo: true,
  locations: [
    {
      id: 'loc-1',
      name: 'Villa Montallegro',
      address: 'Via Monte Zovetto 27, 16145 Genova (GE)',
    },
    {
      id: 'loc-2',
      name: 'Studio Privato',
      address: 'Inserire indirizzo ambulatorio',
    },
  ],
};
