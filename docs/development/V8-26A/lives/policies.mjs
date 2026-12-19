// These are attention budgets and consent, not gameplay rules. Frozen before tuning.
export const seeds = [17,42,73,29,37,41,61,83,97,1301,2903,5501]
export const holdouts = seeds.slice(-3)
export const profiles = {
  missed:      {route:'adaptive', minutes:5, visits:1, aim:'catch-up', skipRead:2},
  traditional: {route:'traditional',minutes:15, visits:2, aim:'old-weapon'},
  bonded:      {route:'free', minutes:15, visits:2, aim:'oath'},
  quiet:       {route:'traditional',minutes:5, visits:1, aim:'background', retain:true},
  expert:      {route:'adaptive',minutes:40, visits:3, aim:'frontier', manual:true},
  builder:     {route:'free', minutes:15, visits:3, aim:'shape'},
  collector:   {route:'adaptive',minutes:15, visits:2, aim:'material'},
  spread:      {route:'adaptive',minutes:15, visits:3, aim:'try-several'},
  returning:   {route:'traditional',minutes:5, visits:1, aim:'catch-up', returnLater:true},
  veteran:     {route:'free', minutes:40, visits:2, aim:'legacy'},
}
export const day = 86400000
export const base = '5fadb47ad9464a3531b5d9e5db7e52b7a120a13c'
export const sha = s => import('node:crypto').then(({createHash})=>createHash('sha256').update(s).digest('hex'))
