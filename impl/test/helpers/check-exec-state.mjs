import fs from 'fs';
const s = JSON.parse(fs.readFileSync('execution_state.json', 'utf-8'));
const ids = ['OBJ-067','OBJ-068','OBJ-038','OBJ-057','OBJ-075',
  'OBJ-059','OBJ-060','OBJ-061','OBJ-062','OBJ-063','OBJ-064','OBJ-065','OBJ-066'];
ids.forEach(id => console.log(id, s.nodes[id]?.exec_status || 'NOT FOUND'));
