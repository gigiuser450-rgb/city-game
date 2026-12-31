const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizePlayerName,validPlayerName}=require('../server');

test('normalizes Arabic letter variants, marks, symbols and repeated letters',()=>{
 assert.equal(normalizePlayerName('إِبْــنُ!'), 'ابن');
 assert.equal(normalizePlayerName('مـــحــمـــد'), 'محمد');
 assert.equal(normalizePlayerName('هُدى'), 'هدي');
});
test('rejects multi-word parent-directed insults after normalization',()=>{
 for(const name of ['ابن القحبة','ولد الشرموطة','يلعن أمك','يلعن ابوك','الع ن امك','العن ابوك','ك س امك','ك س ابوك','حقب ه','اب ن العطره','ا ب ن ـ ا ل ق ح ب ة','يـلـعـن*أمـك'])
  assert.equal(validPlayerName(name),false,name);
});
test('rejects insult words even when separated by symbols or stretched',()=>{
 for(const name of ['ك ل ب','كـلـب','حيوان','حــمــار','قحبة','ابن العاهرة','كسمك'])
  assert.equal(validPlayerName(name),false,name);
});
test('keeps ordinary names and rejects links and phone-like numbers',()=>{
 for(const name of ['PlayerOne','محمد','Abdullah_22','سعودي'])
  assert.equal(validPlayerName(name),true,name);
 for(const name of ['https://example.com','example.com','0501234567','12345678'])
  assert.equal(validPlayerName(name),false,name);
});
