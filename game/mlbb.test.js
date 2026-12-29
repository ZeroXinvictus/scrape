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

const searchByName = mlbb.buildSearchRequest('SomePlayer')
assert.strictEqual(searchByName.cmdId, 11153)
assert.strictEqual(searchByName.responseCmdId, 11154)
assert.strictEqual(searchByName.fields.sName, 'SomePlayer')
assert.strictEqual(searchByName.fields.ulUid, '0')
const searchByUid = mlbb.buildSearchRequest('123456789')
assert.strictEqual(searchByUid.fields.ulUid, '123456789')
assert.strictEqual(searchByUid.fields.sName, '')

const cardReq = mlbb.getCommand('Role_GetCardInfo_CS', 'iRoleId=123456789', 'iZoneId=1234')
assert.strictEqual(cardReq.cmdId, 11498)
assert.strictEqual(cardReq.responseCmdId, 11499)
assert.strictEqual(cardReq.fields.iRoleId, '123456789')
assert.strictEqual(cardReq.fields.iZoneId, 1234)
const visitReq = mlbb.getCommand('Cmd_Role_GetVisitorList_CS', 'iClientParam=2')
assert.strictEqual(visitReq.cmdId, 111061)
assert.strictEqual(visitReq.responseCmdId, 111062)
assert.strictEqual(visitReq.fields.iClientParam, 2)
const likerReq = mlbb.getCommand('Cmd_Role_GetLikerList_CS')
assert.strictEqual(likerReq.cmdId, 111063)
assert.strictEqual(likerReq.responseCmdId, 111064)
assert.throws(() => mlbb.getCommand('Role_GetCardInfo_CS', 'iRoleId'), /format field=value/)
assert.throws(() => mlbb.getCommand('Role_GetCardInfo_CS', 'salah=1'), /field tidak dikenal/)

const calls = []
const client = mlbb.createClient({ send: r => { calls.push(r); return r } })
client.stalk('42', '3001')
client.findFriend('SomePlayer')
client.findFriend('99')
client.friendBaseInfo('42', '3001')
client.cardInfo('42', '3001')
client.battleInfo('42', '3001')
client.heroInfo('42', '3001')
client.leagueInfo('42', '3001')
client.cardList()
client.visitList(0)
client.likerList()
assert.strictEqual(calls.length, 11)
assert.strictEqual(calls[0].cmdId, 10143)
assert.strictEqual(calls[0].fields.uiSvrId, 3001)
assert.strictEqual(calls[1].cmdId, 11153)
assert.strictEqual(calls[1].fields.sName, 'SomePlayer')
assert.strictEqual(calls[2].fields.ulUid, '99')
assert.strictEqual(calls[3].cmdId, 10157)
assert.strictEqual(calls[4].cmdId, 11498)
assert.strictEqual(calls[5].cmdId, 10159)
assert.strictEqual(calls[6].cmdId, 10161)
assert.strictEqual(calls[7].cmdId, 10165)
assert.strictEqual(calls[8].cmdId, 10431)
assert.strictEqual(calls[9].cmdId, 111061)
assert.strictEqual(calls[10].cmdId, 111063)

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
assert.strictEqual(parsed.fieldCount, 136)
assert.strictEqual(parsed.fields.sName, 'Example')
assert.strictEqual(parsed.fields.uiLevel, 60)
assert.strictEqual(parsed.fields.stTikTokPageInfo, null)
assert.deepStrictEqual(parsed.unknown, {})
assert.throws(() => mlbb.formatProfile('bukan-json'), /file\/json tidak ditemukan/)

const findRes = mlbb.parseResponse('Cmd_Friend_FindFriends_SC', { vecFriends: [{ ulUid: '1', sName: 'A' }], extra: 1 }, true)
assert.strictEqual(findRes.name, 'Cmd_Friend_FindFriends_SC')
assert.strictEqual(findRes.fieldCount, 1)
assert.strictEqual(findRes.filled, 1)
assert.strictEqual(findRes.fields.vecFriends.length, 1)
assert.strictEqual(findRes.unknown.extra, 1)
assert.strictEqual(mlbb.parseResponse('Cmd_Role_GetPlayerBaseInfo_SC', { sName: 'X' }).fieldCount, 136)
assert.strictEqual(mlbb.parseResponse('Cmd_Role_GetPlayerBaseInfo_SC', { sName: 'X' }).fields.sName, 'X')

console.log(JSON.stringify({ status: true, result: 'selftest ok: ' + calls.length + ' request, search/get/parse/profile ok' }, null, 2))
