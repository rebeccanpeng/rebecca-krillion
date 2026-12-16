// Initial game content. The server copies this into the database on first run.
// After that, the admin portal at /admin is the source of truth.
export const SEED_PACK = {
  format: 'deep-dive',
  version: 2,
  title: 'all about rebecca',
  description: 'how well do you know meeeeeeeee!',
  seconds: 24,
  categories: [
    { id: 'plankton', name: 'Plankton', points: 10, color: '#afbdcb' },
    { id: 'too-clever', name: 'Too Clever', points: 15, color: '#ffb16b' },
    { id: 'schooler', name: 'Schooler', points: 30, color: '#79cfdf' },
    { id: 'rare', name: 'Rare', points: 60, color: '#6af0bb' },
    { id: 'deep-cut', name: 'Deep Cut', points: 85, color: '#c49aff' },
    { id: 'krillion', name: 'One in a Krillion', points: 100, color: '#ff5896' }
  ],
  questions: [
    {
      prompt: 'countries rebecca has been to',
      answers: [
        { text: 'USA', category: 'plankton', aliases: ['United States', 'United States of America', 'US', 'America'] },
        { text: 'Japan', category: 'plankton', aliases: [] },
        { text: 'Taiwan', category: 'plankton', aliases: [] },
        { text: 'Vietnam', category: 'schooler', aliases: ['Viet Nam'] },
        { text: 'United Kingdom', category: 'schooler', aliases: ['UK', 'Great Britain', 'Britain', 'England'] },
        { text: 'Korea', category: 'schooler', aliases: ['South Korea', 'Republic of Korea'] },
        { text: 'Singapore', category: 'schooler', aliases: [] },
        { text: 'Spain', category: 'schooler', aliases: [] },
        { text: 'Ireland', category: 'schooler', aliases: [] },
        { text: 'Mexico', category: 'schooler', aliases: [] },
        { text: 'France', category: 'schooler', aliases: [] },
        { text: 'Germany', category: 'schooler', aliases: [] },
        { text: 'Netherlands', category: 'schooler', aliases: ['The Netherlands', 'Holland'] },
        { text: 'Malaysia', category: 'rare', aliases: [] },
        { text: 'Portugal', category: 'rare', aliases: [] },
        { text: 'Denmark', category: 'rare', aliases: [] },
        { text: 'Sweden', category: 'rare', aliases: [] },
        { text: 'Norway', category: 'rare', aliases: [] },
        { text: 'Iceland', category: 'rare', aliases: [] },
        { text: 'Italy', category: 'rare', aliases: [] },
        { text: 'Thailand', category: 'rare', aliases: [] },
        { text: 'The Bahamas', category: 'rare', aliases: ['Bahamas'] },
        { text: 'Luxembourg', category: 'deep-cut', aliases: ['Luxemborg'] },
        { text: 'United Arab Emirates', category: 'deep-cut', aliases: ['UAE'] },
        { text: 'Belgium', category: 'deep-cut', aliases: [] },
        { text: 'Austria', category: 'deep-cut', aliases: [] },
        { text: 'Aruba', category: 'krillion', aliases: [] }
      ]
    },
    {
      prompt: 'colleges rebecca applied to',
      answers: [
        { text: 'Penn', category: 'plankton', aliases: ['UPenn', 'University of Pennsylvania'] },
        { text: 'Pitt', category: 'plankton', aliases: ['University of Pittsburgh'] },
        { text: 'CMU', category: 'plankton', aliases: ['Carnegie Mellon', 'Carnegie Mellon University'] },
        { text: 'MIT', category: 'schooler', aliases: ['Massachusetts Institute of Technology'] },
        { text: 'Columbia', category: 'schooler', aliases: ['Columbia University'] },
        { text: 'Cornell', category: 'schooler', aliases: ['Cornell University'] },
        { text: 'Caltech', category: 'rare', aliases: ['California Institute of Technology'] },
        { text: 'Case Western Reserve', category: 'rare', aliases: ['Case Western', 'CWRU', 'Case Western Reserve University'] },
        { text: 'Boston University', category: 'rare', aliases: ['BU'] },
        { text: 'UIUC', category: 'rare', aliases: ['University of Illinois', 'University of Illinois Urbana-Champaign', 'U of I'] },
        { text: 'UC Berkeley', category: 'rare', aliases: ['Berkeley', 'Cal', 'University of California Berkeley'] },
        { text: 'UNC Chapel Hill', category: 'deep-cut', aliases: ['UNC', 'North Carolina', 'University of North Carolina'] },
        { text: 'UCLA', category: 'deep-cut', aliases: ['University of California Los Angeles'] },
        { text: 'Northeastern', category: 'deep-cut', aliases: ['NEU', 'Northeastern University'] },
        { text: 'Robert Morris University', category: 'krillion', aliases: ['RMU', 'Robert Morris'] }
      ]
    },
    {
      prompt: 'sports rebecca has played',
      answers: [
        { text: 'Tennis', category: 'plankton', aliases: [] },
        { text: 'Ballet', category: 'schooler', aliases: [] },
        { text: 'Softball', category: 'rare', aliases: [] },
        { text: 'Horseback riding', category: 'deep-cut', aliases: ['Equestrian', 'Horse riding'] },
        { text: 'Figure skating', category: 'krillion', aliases: ['Ice skating'] }
      ]
    },
    {
      prompt: 'cities rebecca has lived in (the official city in my address)',
      answers: [
        { text: 'Long Island City', category: 'plankton', aliases: ['LIC'] },
        { text: 'Philadelphia', category: 'plankton', aliases: ['Philly'] },
        { text: 'Gibsonia', category: 'schooler', aliases: [] },
        { text: 'Ho Chi Minh City', category: 'rare', aliases: ['HCMC', 'Saigon'] },
        { text: 'Reston', category: 'rare', aliases: [] },
        { text: 'Rochester Hills', category: 'deep-cut', aliases: [] },
        { text: 'Lubbock', category: 'deep-cut', aliases: [] },
        { text: 'Meguro', category: 'krillion', aliases: ['Meguro City'] }
      ]
    },
    {
      prompt: 'instruments rebecca has played',
      answers: [
        { text: 'Piano', category: 'plankton', aliases: [] },
        { text: 'Violin', category: 'schooler', aliases: [] },
        { text: 'Saxophone', category: 'rare', aliases: ['Sax'] },
        { text: 'Tuba', category: 'deep-cut', aliases: [] },
        { text: 'Sousaphone', category: 'krillion', aliases: [] }
      ]
    },
    {
      prompt: 'companies rebecca has worked at',
      answers: [
        { text: 'Palantir', category: 'plankton', aliases: ['Palantir Technologies'] },
        { text: 'Capital One', category: 'schooler', aliases: [] },
        { text: 'University of Pennsylvania', category: 'schooler', aliases: ['Penn', 'UPenn'] },
        { text: 'KPMG Ignition Tokyo', category: 'rare', aliases: ['KPMG'] },
        { text: 'Kode With Klossy', category: 'deep-cut', aliases: ['KWK'] },
        { text: 'Juni Learning', category: 'deep-cut', aliases: ['Juni'] },
        { text: 'Phenikaa MaaS', category: 'krillion', aliases: ['Phenikaa'] }
      ]
    }
  ]
};
