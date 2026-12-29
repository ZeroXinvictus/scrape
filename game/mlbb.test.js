/**
▸ 𝗡𝗮𝗺𝗲 : mlbb.test.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : Self-test modul protokol Mobile Legends: Bang Bang (game/mlbb.js)
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark
**/

const assert = require('assert')
const mlbb = require('./mlbb')

const req = mlbb.buildStalkRequest('123456789', '1234')
assert.strictEqual(req.cmdId, 10143)
assert.strictEqual(req.responseCmdId, 10144)
assert.deepStrictEqual(req.fields, { ulUid: '123456789', uiSvrId: 1234, sRewardPredictId: '' })

const base = mlbb.getProto('Cmd_Role_GetPlayerBaseInfo_SC')
assert.strictEqual(base.source, '08255.luac.lua')
assert.ok(base.fields.some(f => f.name === 'ulUid' && f.id === 0))
assert.ok(base.fields.some(f => f.name === 'sName' && f.id === 2))
assert.ok(base.fields.some(f => f.name === 'iBattleTotalNum' && f.id === 22))

const loginAuth = mlbb.getProto('Cmd_Login_Auth_CS')
assert.strictEqual(loginAuth.fields.length, 25)
assert.strictEqual(loginAuth.fields[0].name, 'sAccountName')

assert.strictEqual(mlbb.data.cmdIds.CmdId_Login_Auth_CS, 1)
assert.strictEqual(mlbb.data.cmdIds.CmdId_Role_GetPlayerBaseInfo_SC, 10144)
assert.strictEqual(mlbb.data.cmdIds.CmdId_Role_GetVisitorList_CS, 111061)
assert.strictEqual(mlbb.data.cmdIds.CmdId_Role_GetLikerList_SC, 111064)

const calls = []
const client = mlbb.createClient({ send: r => { calls.push(r); return r } })
client.stalk('42', '3001')
client.findFriend('SomePlayer')
client.findFriend('99')
assert.strictEqual(calls[0].cmdId, 10143)
assert.strictEqual(calls[0].fields.uiSvrId, 3001)
assert.strictEqual(calls[1].cmdId, 11153)
assert.strictEqual(calls[1].fields.sName, 'SomePlayer')
assert.strictEqual(calls[2].fields.ulUid, '99')

assert.throws(() => mlbb.buildStalkRequest('abc', '1'), /uid wajib angka/)
assert.throws(() => mlbb.buildStalkRequest('1', 'x'), /zone wajib angka/)
assert.throws(() => mlbb.getProto('nope'), /proto tidak ditemukan/)

const sample = {
  ulUid: '100000001',
  uiSvrId: 1234,
  sName: 'Example',
  uiLevel: 60,
  uiPVPRank: 7,
  iMythPoint: 1234,
  iBattleTotalNum: 5000,
  iFansNum: 12,
  uiHeroNum: 130,
  uiHeroSkinNum: 400,
  stPlayerCollection: { uiCollectionLv: 5, uiTotalScore: 9000, uiHeroCompleteCnt: 120, uiSuitCompleteCnt: 50, uRank: 3, iBelikeCount: 77 },
  vVisitors: [{ iVisitTime: 1 }],
  vSkinList: [{ uiSkinId: 101 }]
}
const parsed = mlbb.formatProfile(sample, true)
assert.strictEqual(parsed.profile.uid, '100000001')
assert.strictEqual(parsed.profile.name, 'Example')
assert.strictEqual(parsed.profile.rank.mythPoint, 1234)
assert.strictEqual(parsed.profile.collection.totalScore, 9000)
assert.strictEqual(parsed.profile.battle.heroSkinNum, 400)
assert.strictEqual(parsed.profile.social.visitors.length, 1)
assert.strictEqual(parsed.raw.sName, 'Example')
assert.throws(() => mlbb.formatProfile('bukan-json'), /file\/json tidak ditemukan/)

console.log(JSON.stringify({ status: true, result: 'selftest ok: ' + calls.length + ' request, profile parse ok' }, null, 2))
