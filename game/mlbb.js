/**
▸ 𝗡𝗮𝗺𝗲 : mlbb.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://mobilelegends.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : Bedah protokol Mobile Legends: Bang Bang (com.mobile.legends) dari APK v22.2.38.12584: tabel cmdId, definisi struct SDP (player base info, friend base info, battle info, hero info, card info, visitor/liker, login), endpoint server, penyusun request/parser respons untuk fitur lihat profil, search pemain, dan data lainnya. Codec SDP + handshake login ada di native C# (libcsharp/libfirst/liblogic) yang diunduh saat runtime, bukan di APK; transport diinject lewat createClient({ send }).
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- cmds [filter]
- proto <nama>
- stalk <uid> <zone>
- search <nama|uid>
- get <Cmd_CS> [field=value ...]
- parse <Cmd_SC> <json|file> [full]
- profile <json|file> [full]
- endpoints
- probe <host> <port>
**/

const net = require('net')
const fs = require('fs')
const data = {
  "app": "Mobile Legends: Bang Bang",
  "package": "com.mobile.legends",
  "apkVersion": "22.2.38.12584",
  "apkVersionCode": 1211812584,
  "apkMd5": "4dc059fb0b5b11b59d68fbc8d70980bf",
  "source": "static dissection of MLBB APK v22.2.38.12584 Lua bytecode (assets/Resources4-*.dat -> android/lua/logic.unity3d)",
  "endpoints": {
    "login": [
      {
        "host": "login.ml.youngjoygame.com",
        "port": 30021
      },
      {
        "host": "newlogin.ml.youngjoygame.com",
        "port": 30021
      },
      {
        "host": "login-mlus.mproject.skystone.games",
        "port": 30021
      },
      {
        "host": "global-login.ml.youngjoygame.com",
        "port": 30021
      }
    ],
    "report": [
      {
        "host": "report.ml.youngjoygame.com",
        "port": 30071
      },
      {
        "host": "report-mlus.mproject.skystone.games",
        "port": 30071
      },
      {
        "host": "global-report.ml.youngjoygame.com",
        "port": 30071
      }
    ],
    "log": {
      "host": "169.57.143.242",
      "port": 9992
    },
    "getVersionUrl": "https://loginclientversion.ml.youngjoygame.com:30022",
    "ipUrl": "http://ip.ml.youngjoygame.com:30220/myip",
    "cdnHosts": [
      "http://akmcdn.ml.youngjoygame.com/res_version5/",
      "http://mobagame.cdn.oa.mt/res_version5/",
      "http://wscdn.ml.youngjoygame.com/",
      "http://pldtcdn.ml.youngjoygame.com"
    ]
  },
  "cmdIds": {
    "CmdId_Login_Auth_CS": 1,
    "CmdId_Login_Auth_SC": 2,
    "CmdId_Login_GetZone_CS": 3,
    "CmdId_Login_GetZone_SC": 4,
    "CmdId_Login_CheckUpgrade_CS": 5,
    "CmdId_Login_CheckUpgrade_SC": 6,
    "CmdId_Login_GetBulletin_CS": 7,
    "CmdId_Login_GetBulletin_SC": 8,
    "CmdId_Login_UpdateDeviceToken_CS": 9,
    "CmdId_Login_UpdateDeviceToken_SC": 10,
    "CmdId_Login_GetRegion_CS": 11,
    "CmdId_Login_GetRegion_SC": 12,
    "CmdId_Login_Agree_CS": 25,
    "CmdId_Login_Agree_SC": 26,
    "CmdId_Role_SetName_CS": 10107,
    "CmdId_Role_SetName_SC": 10108,
    "CmdId_Role_SetFaceId_CS": 10109,
    "CmdId_Role_SetFaceId_SC": 10110,
    "CmdId_Role_SetNationality_CS": 10111,
    "CmdId_Role_SetNationality_SC": 10112,
    "CmdId_Role_SetTips_CS": 10113,
    "CmdId_Role_SetTips_SC": 10114,
    "CmdId_Role_SetClientInfo_CS": 10115,
    "CmdId_Role_SetClientInfo_SC": 10116,
    "CmdId_Role_GetBaseInfo_CS": 10127,
    "CmdId_Role_GetBaseInfo_SC": 10128,
    "CmdId_Role_SetGender_CS": 10131,
    "CmdId_Role_SetGender_SC": 10132,
    "CmdId_Role_SetSign_CS": 10139,
    "CmdId_Role_SetSign_SC": 10140,
    "CmdId_Role_GetPlayerBaseInfo_CS": 10143,
    "CmdId_Role_GetPlayerBaseInfo_SC": 10144,
    "CmdId_Role_GetPlayerBattleInfo_CS": 10145,
    "CmdId_Role_GetPlayerBattleInfo_SC": 10146,
    "CmdId_Role_GetPlayerHeroInfo_CS": 10147,
    "CmdId_Role_GetPlayerHeroInfo_SC": 10148,
    "CmdId_Role_GetPlayerLiveInfo_CS": 10149,
    "CmdId_Role_GetPlayerLiveInfo_SC": 10150,
    "CmdId_Role_GetRoleStatus_CS": 10153,
    "CmdId_Role_GetRoleStatus_SC": 10154,
    "CmdId_Role_FriendBaseInfo_CS": 10157,
    "CmdId_Role_FriendBaseInfo_SC": 10158,
    "CmdId_Role_GetPlayerBattleInfo_New_CS": 10159,
    "CmdId_Role_GetPlayerBattleInfo_New_SC": 10160,
    "CmdId_Role_GetPlayerHeroInfo_New_CS": 10161,
    "CmdId_Role_GetPlayerHeroInfo_New_SC": 10162,
    "CmdId_Role_GetPlayerLeagueInfo_CS": 10165,
    "CmdId_Role_GetPlayerLeagueInfo_SC": 10166,
    "CmdId_Role_SetHideProfileInfo_CS": 10175,
    "CmdId_Role_SetHideProfileInfo_SC": 10176,
    "CmdId_Account_Tiktok_Login_CS": 10255,
    "CmdId_Account_Tiktok_Login_SC": 10256,
    "CmdId_Role_SetClientBool_CS": 10341,
    "CmdId_Role_SetClientBool_SC": 10342,
    "CmdId_Role_GetPersonalCardList_CS": 10431,
    "CmdId_Role_GetPersonalCardList_SC": 10432,
    "CmdId_Role_SetPersonalCard_CS": 10433,
    "CmdId_Role_SetPersonalCard_SC": 10434,
    "CmdId_Role_SetBgPicture_CS": 10437,
    "CmdId_Role_SetBgPicture_SC": 10438,
    "CmdId_Role_SetSecondRoadFlag_CS": 10439,
    "CmdId_Role_SetSecondRoadFlag_SC": 10440,
    "CmdId_Role_SetInviteBackground_CS": 10443,
    "CmdId_Role_SetInviteBackground_SC": 10444,
    "CmdId_Role_SetRoomBackground_CS": 10447,
    "CmdId_Role_SetRoomBackground_SC": 10448,
    "CmdId_Role_SetAchievementStyleBoard_CS": 10451,
    "CmdId_Role_SetAchievementStyleBoard_SC": 10452,
    "CmdId_Role_SetMatchEffect_CS": 10455,
    "CmdId_Role_SetMatchEffect_SC": 10456,
    "CmdId_Role_SetShowHonor_CS": 10767,
    "CmdId_Role_SetShowHonor_SC": 10768,
    "CmdId_Role_SetHonorSetting_CS": 10769,
    "CmdId_Role_SetHonorSetting_SC": 10770,
    "CmdId_Friend_GetFriendList_CS": 11151,
    "CmdId_Friend_GetFriendList_SC": 11152,
    "CmdId_Friend_FindFriends_CS": 11153,
    "CmdId_Friend_FindFriends_SC": 11154,
    "CmdId_Friend_AddFriend_SC": 11156,
    "CmdId_Friend_RecommendFriend_CS": 11172,
    "CmdId_Friend_RecommendFriend_SC": 11173,
    "CmdId_BlackGroup_GetRoleInfo_CS": 11480,
    "CmdId_BlackGroup_GetRoleInfo_SC": 11481,
    "CmdId_BlackGroup_GetCommonGroupInfo_CS": 11490,
    "CmdId_BlackGroup_GetCommonGroupInfo_SC": 11491,
    "CmdId_BlackGroup_GetCard_CS": 11494,
    "CmdId_BlackGroup_GetCard_SC": 11495,
    "CmdId_Role_GetCardInfo_CS": 11498,
    "CmdId_Role_GetCardInfo_SC": 11499,
    "CmdId_BlackGroup_GetRoleStatus_CS": 11510,
    "CmdId_BlackGroup_GetRoleStatus_SC": 11511,
    "CmdId_Role_SetCardModel_CS": 11840,
    "CmdId_Role_SetCardModel_SC": 11841,
    "CmdId_Role_SetCardPhoto_CS": 11842,
    "CmdId_Role_SetCardPhoto_SC": 11843,
    "CmdId_Role_SetIdentityCard_CS": 11844,
    "CmdId_Role_SetIdentityCard_SC": 11845,
    "CmdId_Role_SetChatEffect_CS": 12778,
    "CmdId_Role_SetChatEffect_SC": 12779,
    "CmdId_Role_SetProfShowType_CS": 12780,
    "CmdId_Role_SetProfShowType_SC": 12781,
    "CmdId_Role_SetRankShowType_CS": 12782,
    "CmdId_Role_SetRankShowType_SC": 12783,
    "CmdId_Role_SetNameShowType_CS": 12786,
    "CmdId_Role_SetNameShowType_SC": 12787,
    "CmdId_Role_SetIllustrateCornerEffectSwitch_CS": 19418,
    "CmdId_Role_SetIllustrateCornerEffectSwitch_SC": 19419,
    "CmdId_BatchGetRoleBaseInfo_CS": 19421,
    "CmdId_BatchGetRoleBaseInfo_SC": 19422,
    "CmdId_Role_GetBattleInfoByType_CS": 19423,
    "CmdId_Role_GetBattleInfoByType_SC": 19424,
    "CmdId_Role_SetSeasonAchievementAllRoadStyleBoard_CS": 19647,
    "CmdId_Role_SetSeasonAchievementAllRoadStyleBoard_SC": 19648,
    "CmdId_Role_GetLikeUnread_CS": 19711,
    "CmdId_Role_GetLikeUnread_SC": 19712,
    "CmdId_Role_SetProfileHlEmoji_CS": 19715,
    "CmdId_Role_SetProfileHlEmoji_SC": 19716,
    "CmdId_Role_SetSocialRecomTeamLabel_CS": 19733,
    "CmdId_Role_SetSocialRecomTeamLabel_SC": 19734,
    "CmdId_City_SendChat_CS": 110001,
    "CmdId_City_SendChat_SC": 110002,
    "CmdId_Friend_GetFriendList_New_CS": 110025,
    "CmdId_Friend_GetFriendList_New_SC": 110026,
    "CmdId_Friend_Search_Conditionally_CS": 110043,
    "CmdId_Friend_Search_Conditionally_SC": 110044,
    "CmdId_Role_SetRoleCardShow_CS": 110721,
    "CmdId_Role_SetRoleCardShow_SC": 110722,
    "CmdId_Role_Set_Visit_Switch_CS": 111055,
    "CmdId_Role_Set_Visit_Switch_SC": 111056,
    "CmdId_Role_Set_HideDiamondVipBadge_CS": 111057,
    "CmdId_Role_Set_HideDiamondVipBadge_SC": 111058,
    "CmdId_Role_GetVisitorList_CS": 111061,
    "CmdId_Role_GetVisitorList_SC": 111062,
    "CmdId_Role_GetLikerList_CS": 111063,
    "CmdId_Role_GetLikerList_SC": 111064,
    "CmdId_Role_Set_Hide_Login_CS": 111081,
    "CmdId_Role_Set_Hide_Login_SC": 111082,
    "CmdId_Role_Set_Preload_Switch_CS": 111083,
    "CmdId_Role_Set_Preload_Switch_SC": 111084,
    "CmdId_Role_Set_Hide_Rank_CS": 111085,
    "CmdId_Role_Set_Hide_Rank_SC": 111086,
    "CmdId_Role_Set_BattleEndInvite_Switch_CS": 111089,
    "CmdId_Role_Set_BattleEndInvite_Switch_SC": 111090
  },
  "structs": {
    "_meta": {
      "apkVersion": "22.2.38.12584",
      "package": "com.mobile.legends",
      "cmdIdSource": [
        "lua/08255.luac",
        "lua/08256.luac",
        "lua/08258.luac"
      ],
      "protoSource": [
        "lua/08255.luac",
        "lua/08256.luac",
        "lua/08258.luac"
      ],
      "sender": "lua/08227.luac (GameReceiveMessageLua)",
      "transport": "C# native NetworkManager / SdpPackerImpl / SdpUnpackerImpl (libcsharp, libfirst, liblogic) - not shipped in APK, downloaded at runtime",
      "typeCodes": {
        "1": "bool",
        "7": "int32",
        "8": "uint32",
        "9": "int64",
        "10": "uint64",
        "11": "float",
        "12": "double",
        "13": "string"
      }
    },
    "Cmd_Role_GetPlayerBaseInfo_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "sRewardPredictId": {
          "id": 2,
          "type": 13,
          "default": ""
        }
      }
    },
    "Cmd_Role_GetPlayerBaseInfo_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "sName": {
          "id": 2,
          "type": 13,
          "default": ""
        },
        "uiLevel": {
          "id": 3,
          "type": 8,
          "default": 0
        },
        "uiFaceId": {
          "id": 4,
          "type": 8,
          "default": 0
        },
        "uiNationality": {
          "id": 5,
          "type": 8,
          "default": 0
        },
        "uiRankLevel": {
          "id": 6,
          "type": 8,
          "default": 0
        },
        "uiHeroNum": {
          "id": 9,
          "type": 8,
          "default": 0
        },
        "uiHeroSkinNum": {
          "id": 10,
          "type": 8,
          "default": 0
        },
        "uiPVPRank": {
          "id": 11,
          "type": 8,
          "default": 0
        },
        "iFaceBorderId": {
          "id": 13,
          "type": 8,
          "default": 0
        },
        "sFacePath": {
          "id": 14,
          "type": 13,
          "default": ""
        },
        "uiHistoryRankLevel": {
          "id": 15,
          "type": 8,
          "default": 0
        },
        "uiGender": {
          "id": 16,
          "type": 8,
          "default": 0
        },
        "sTeamName": {
          "id": 17,
          "type": 13,
          "default": ""
        },
        "sTeamSimpleName": {
          "id": 18,
          "type": 13,
          "default": ""
        },
        "sSign": {
          "id": 19,
          "type": 13,
          "default": ""
        },
        "iReputation": {
          "id": 20,
          "type": 7,
          "default": 0
        },
        "iStarVipExpireTime": {
          "id": 21,
          "type": 8,
          "default": 0
        },
        "iBattleTotalNum": {
          "id": 22,
          "type": 8,
          "default": 0
        },
        "iFansNum": {
          "id": 23,
          "type": 8,
          "default": 0
        },
        "iBeSupportNum": {
          "id": 24,
          "type": 8,
          "default": 0
        },
        "iCrestLevel": {
          "id": 25,
          "type": 8,
          "default": 0
        },
        "vMedal": {
          "id": 26,
          "type": "SdpVector",
          "default": "nil"
        },
        "vVisitors": {
          "id": 27,
          "type": "SdpVector",
          "default": "nil"
        },
        "vecHerosLastBuy": {
          "id": 28,
          "type": "SdpVector",
          "default": "nil"
        },
        "vecSkinsLastBuy": {
          "id": 29,
          "type": "SdpVector",
          "default": "nil"
        },
        "vecUsedHero": {
          "id": 30,
          "type": "SdpVector",
          "default": "nil"
        },
        "uiStatus": {
          "id": 31,
          "type": 8,
          "default": 0
        },
        "bOpenLive": {
          "id": 32,
          "type": 1,
          "default": "false"
        },
        "iCertify": {
          "id": 33,
          "type": 8,
          "default": 0
        },
        "iTeamId": {
          "id": 34,
          "type": 8,
          "default": 0
        },
        "bFaceHD": {
          "id": 35,
          "type": 1,
          "default": "false"
        },
        "bHasSocial": {
          "id": 36,
          "type": 1,
          "default": "false"
        },
        "iStatueNum": {
          "id": 37,
          "type": 8,
          "default": 0
        },
        "iLeagueWCNum": {
          "id": 38,
          "type": 8,
          "default": 0
        },
        "iLeagueFCNum": {
          "id": 39,
          "type": 8,
          "default": 0
        },
        "stCurTitle": {
          "id": 40,
          "type": "CmdTitle",
          "default": "nil"
        },
        "vDisAchieveId": {
          "id": 41,
          "type": "SdpVector",
          "default": "nil"
        },
        "iSurvivalRankId": {
          "id": 42,
          "type": 8,
          "default": 0
        },
        "iSurvivalMaxRankId": {
          "id": 43,
          "type": 8,
          "default": 0
        },
        "iMPLCertifyTime": {
          "id": 44,
          "type": 8,
          "default": 0
        },
        "iMythPoint": {
          "id": 45,
          "type": 8,
          "default": 0
        },
        "bMythEvaled": {
          "id": 46,
          "type": 1,
          "default": "false"
        },
        "iHistoryMythPoint": {
          "id": 47,
          "type": 8,
          "default": 0
        },
        "iBanSignRestTime": {
          "id": 48,
          "type": 8,
          "default": 0
        },
        "iBanUploadFaceRestTime": {
          "id": 49,
          "type": 8,
          "default": 0
        },
        "iBanChatRestTime": {
          "id": 50,
          "type": 8,
          "default": 0
        },
        "uiMagicChessSeasonID": {
          "id": 60,
          "type": 8,
          "default": 0
        },
        "uiMagicChessCupNum": {
          "id": 61,
          "type": 8,
          "default": 0
        },
        "uiMagicChessRankID": {
          "id": 62,
          "type": 8,
          "default": 0
        },
        "uiMagicChessCupNumMax": {
          "id": 63,
          "type": 8,
          "default": 0
        },
        "uiMagicChessRankIDMax": {
          "id": 64,
          "type": 8,
          "default": 0
        },
        "uiDefenceRankId": {
          "id": 65,
          "type": 8,
          "default": 0
        },
        "uiDefenceEloScore": {
          "id": 66,
          "type": 8,
          "default": 0
        },
        "uiDefenceRankIDMax": {
          "id": 67,
          "type": 8,
          "default": 0
        },
        "uiDefenceRankScoreMax": {
          "id": 68,
          "type": 8,
          "default": 0
        },
        "iTeamMCLChampionExpireTime": {
          "id": 69,
          "type": 8,
          "default": 0
        },
        "mSocialInfo": {
          "id": 71,
          "type": "SdpMap",
          "default": "nil"
        },
        "bIsPros": {
          "id": 72,
          "type": 1,
          "default": "false"
        },
        "bHideBattleInfo": {
          "id": 73,
          "type": 1,
          "default": "false"
        },
        "vLBSLocation": {
          "id": 74,
          "type": "SdpVector",
          "default": "nil"
        },
        "uiLegendNum": {
          "id": 75,
          "type": 8,
          "default": 0
        },
        "uiMagicChessMagicBeanScore": {
          "id": 76,
          "type": 8,
          "default": 0
        },
        "uiLivePopular": {
          "id": 77,
          "type": 8,
          "default": 0
        },
        "uiArenaCupNum": {
          "id": 78,
          "type": 8,
          "default": 0
        },
        "uiArenaRankID": {
          "id": 79,
          "type": 8,
          "default": 0
        },
        "iContinueBuyStarVipCount": {
          "id": 80,
          "type": 8,
          "default": 0
        },
        "bFakeRole": {
          "id": 81,
          "type": 1,
          "default": "false"
        },
        "vFriendIntimacyList": {
          "id": 82,
          "type": "SdpVector",
          "default": "nil"
        },
        "bUGCFlag": {
          "id": 83,
          "type": 1,
          "default": "false"
        },
        "vGameGalleryList": {
          "id": 84,
          "type": "SdpVector",
          "default": "nil"
        },
        "bReputationSkin": {
          "id": 85,
          "type": 1,
          "default": "false"
        },
        "uiCloseIntimacy": {
          "id": 86,
          "type": 8,
          "default": 0
        },
        "iSkinShowFlag": {
          "id": 87,
          "type": 8,
          "default": 0
        },
        "vSkinShowList": {
          "id": 88,
          "type": "SdpVector",
          "default": "nil"
        },
        "iSkinShowID": {
          "id": 89,
          "type": 8,
          "default": 0
        },
        "iSkinHandbookFlag": {
          "id": 90,
          "type": 8,
          "default": 0
        },
        "vSkinList": {
          "id": 92,
          "type": "SdpVector",
          "default": "nil"
        },
        "iRecentRoad": {
          "id": 93,
          "type": 8,
          "default": 0
        },
        "vRecentHero": {
          "id": 94,
          "type": "SdpVector",
          "default": "nil"
        },
        "stHeroShow": {
          "id": 95,
          "type": "CmdHeroShow",
          "default": "nil"
        },
        "iTotalLoginDays": {
          "id": 96,
          "type": 8,
          "default": 0
        },
        "vAchieveShow": {
          "id": 97,
          "type": "SdpVector",
          "default": "nil"
        },
        "iProfShowType": {
          "id": 98,
          "type": 8,
          "default": 0
        },
        "iRankShowType": {
          "id": 99,
          "type": 8,
          "default": 0
        },
        "mSkinTag": {
          "id": 100,
          "type": "SdpMap",
          "default": "nil"
        },
        "mIllustraionHeroSkinNum": {
          "id": 101,
          "type": "SdpMap",
          "default": "nil"
        },
        "iHaveNewRuneSkillNum": {
          "id": 102,
          "type": 8,
          "default": 0
        },
        "bRankReview": {
          "id": 103,
          "type": 1,
          "default": "false"
        },
        "bRankReviewCanMakeTeam": {
          "id": 104,
          "type": 1,
          "default": "false"
        },
        "iNameShowType": {
          "id": 105,
          "type": 8,
          "default": 0
        },
        "iBgPictureId": {
          "id": 106,
          "type": 8,
          "default": 0
        },
        "iBgPictureDeadline": {
          "id": 107,
          "type": 8,
          "default": 0
        },
        "iHonorMythicNum": {
          "id": 108,
          "type": 8,
          "default": 0
        },
        "iProPlayerCompetitionId": {
          "id": 110,
          "type": 8,
          "default": 0
        },
        "iTeamExp": {
          "id": 111,
          "type": 8,
          "default": 0
        },
        "stPlayerBirthday": {
          "id": 112,
          "type": "PlayerBirthday",
          "default": "nil"
        },
        "uiMCBackgroundItemID": {
          "id": 113,
          "type": 8,
          "default": 0
        },
        "mSkinNumTag": {
          "id": 115,
          "type": "SdpMap",
          "default": "nil"
        },
        "iSubRankID": {
          "id": 116,
          "type": 8,
          "default": 0
        },
        "stAllPlayerMatchInfo": {
          "id": 117,
          "type": "FriendAllPlayerMatchInfo",
          "default": "nil"
        },
        "stPlayerCollection": {
          "id": 118,
          "type": "PlayerCollection",
          "default": "nil"
        },
        "stRoadLevel": {
          "id": 119,
          "type": "CmdHeroCultivateRoadShow",
          "default": "nil"
        },
        "bOpenSubRankID": {
          "id": 121,
          "type": 1,
          "default": "false"
        },
        "m_uiHistorySubRankID": {
          "id": 122,
          "type": 8,
          "default": 0
        },
        "iProPlayerExpireTime": {
          "id": 123,
          "type": 8,
          "default": 0
        },
        "stPlayerArenaMatchInfo": {
          "id": 124,
          "type": "PlayerArenaMatchInfo",
          "default": "nil"
        },
        "stRoadBanPickInfo": {
          "id": 125,
          "type": "PlayerRoadBanPickInfo",
          "default": "nil"
        },
        "iRoleFightPowerValue": {
          "id": 126,
          "type": 9,
          "default": "0"
        },
        "bRoleFightPowerOpen": {
          "id": 127,
          "type": 1,
          "default": "false"
        },
        "stLaneMatchShowInfo": {
          "id": 128,
          "type": "PlayerLaneMatchShowInfo",
          "default": "nil"
        },
        "stPlayerAchieve": {
          "id": 129,
          "type": "PlayerAchieve",
          "default": "nil"
        },
        "stTeamMROInfo": {
          "id": 130,
          "type": "PlayerTeamMROInfo",
          "default": "nil"
        },
        "iStyleBoardId": {
          "id": 131,
          "type": 8,
          "default": 0
        },
        "iStyleBoardDeadline": {
          "id": 132,
          "type": 8,
          "default": 0
        },
        "iSingleLvGetTimes": {
          "id": 133,
          "type": 8,
          "default": 0
        },
        "stSeasonAchieveShow": {
          "id": 134,
          "type": "CmdSeasonAchieveShow",
          "default": "nil"
        },
        "vLBSName": {
          "id": 135,
          "type": "SdpVector",
          "default": "nil"
        },
        "sLbsCountry": {
          "id": 136,
          "type": 13,
          "default": ""
        },
        "bCertifiedLive": {
          "id": 137,
          "type": 1,
          "default": "false"
        },
        "iBeGoldLikeCount": {
          "id": 138,
          "type": 8,
          "default": 0
        },
        "stNameDisplay": {
          "id": 139,
          "type": "ProtoNameDisplay",
          "default": "nil"
        },
        "iAllPlayerTeamMatchRank": {
          "id": 140,
          "type": 8,
          "default": 0
        },
        "iCurHeadAnimation": {
          "id": 141,
          "type": 8,
          "default": 0
        },
        "stWearInfo": {
          "id": 142,
          "type": "PlayerWearInfo",
          "default": "nil"
        },
        "vMostUseHeroIds": {
          "id": 143,
          "type": "SdpVector",
          "default": "nil"
        },
        "mMostUseHero": {
          "id": 144,
          "type": "SdpMap",
          "default": "nil"
        },
        "iBeCommonLikeCount": {
          "id": 145,
          "type": 8,
          "default": 0
        },
        "iBeCollectionlikeCount": {
          "id": 146,
          "type": 8,
          "default": 0
        },
        "iBeProfileHlCommonLike": {
          "id": 147,
          "type": 8,
          "default": 0
        },
        "iMainPageBeLikeCount": {
          "id": 148,
          "type": 8,
          "default": 0
        },
        "iBattleBeSupportNum": {
          "id": 149,
          "type": 8,
          "default": 0
        },
        "vChampionRecord": {
          "id": 150,
          "type": "SdpVector",
          "default": "nil"
        },
        "stTikTokPageInfo": {
          "id": 151,
          "type": "TikTokPageInfo",
          "default": "nil"
        },
        "stCn": {
          "id": 500,
          "type": "RoleGetPlayerBaseInfoCnRsp",
          "default": "nil"
        }
      }
    },
    "Cmd_Role_FriendBaseInfo_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "vRoleKey": {
          "id": 0,
          "type": "SdpVector",
          "default": "nil"
        },
        "bNoStatus": {
          "id": 1,
          "type": 1,
          "default": "false"
        },
        "iClientType": {
          "id": 2,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_FriendBaseInfo_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "vRoleDetail": {
          "id": 0,
          "type": "SdpVector",
          "default": "nil"
        },
        "iClientType": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetPlayerBattleInfo_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "uiMode": {
          "id": 2,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetPlayerBattleInfo_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "iTotalNum": {
          "id": 0,
          "type": 8,
          "default": 0
        },
        "iWinNum": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "iWeekTotal": {
          "id": 2,
          "type": 8,
          "default": 0
        },
        "iWeekMax": {
          "id": 3,
          "type": 8,
          "default": 0
        },
        "iLoseMvpNum": {
          "id": 4,
          "type": 8,
          "default": 0
        },
        "iMvpNum": {
          "id": 5,
          "type": 8,
          "default": 0
        },
        "iKill2": {
          "id": 6,
          "type": 8,
          "default": 0
        },
        "iKill3": {
          "id": 7,
          "type": 8,
          "default": 0
        },
        "iKill4": {
          "id": 8,
          "type": 8,
          "default": 0
        },
        "iKill5": {
          "id": 9,
          "type": 8,
          "default": 0
        },
        "iKillN": {
          "id": 10,
          "type": 8,
          "default": 0
        },
        "iAveKda": {
          "id": 11,
          "type": 8,
          "default": 0
        },
        "iAveJoin": {
          "id": 12,
          "type": 8,
          "default": 0
        },
        "iAveMoney": {
          "id": 13,
          "type": 8,
          "default": 0
        },
        "iAveHurt": {
          "id": 14,
          "type": 8,
          "default": 0
        },
        "iAveBehurted": {
          "id": 15,
          "type": 8,
          "default": 0
        },
        "iAveTowerHurt": {
          "id": 16,
          "type": 8,
          "default": 0
        },
        "mapBattleDataByType": {
          "id": 30,
          "type": "SdpMap",
          "default": "nil"
        }
      }
    },
    "Cmd_Role_GetPlayerBattleInfo_New_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetPlayerBattleInfo_New_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "mapBattleDataByType": {
          "id": 0,
          "type": "SdpMap",
          "default": "nil"
        },
        "uiLevel": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetPlayerHeroInfo_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "sPlayerNameBackup": {
          "id": 2,
          "type": 13,
          "default": ""
        }
      }
    },
    "Cmd_Role_GetPlayerHeroInfo_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "vecHeroDatas": {
          "id": 0,
          "type": "SdpVector",
          "default": "nil"
        }
      }
    },
    "Cmd_Role_GetPlayerHeroInfo_New_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetPlayerHeroInfo_New_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "mapHeroData": {
          "id": 0,
          "type": "SdpMap",
          "default": "nil"
        },
        "mapHeroSkin": {
          "id": 1,
          "type": "SdpMap",
          "default": "nil"
        },
        "mapHeroSkinSource": {
          "id": 2,
          "type": "SdpMap",
          "default": "nil"
        },
        "ulUid": {
          "id": 3,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 4,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetPlayerLiveInfo_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetPlayerLiveInfo_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "stLiveInfo": {
          "id": 0,
          "type": "RoleLiveInfo",
          "default": "nil"
        }
      }
    },
    "Cmd_Role_GetPlayerLeagueInfo_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetPlayerLeagueInfo_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "iWCNum": {
          "id": 0,
          "type": 8,
          "default": 0
        },
        "iFCNum": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "vChampionRecord": {
          "id": 3,
          "type": "SdpVector",
          "default": "nil"
        }
      }
    },
    "Cmd_Role_GetBattleInfoByType_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "iBattleType": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "iZoneId": {
          "id": 2,
          "type": 8,
          "default": 0
        },
        "iRoleId": {
          "id": 3,
          "type": 10,
          "default": "0"
        }
      }
    },
    "Cmd_Role_GetBattleInfoByType_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "iBattleType": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "stBattleDataByType": {
          "id": 2,
          "type": "BattleDataByType",
          "default": "nil"
        },
        "stCurSeasonBattleData": {
          "id": 3,
          "type": "BattleDataByType",
          "default": "nil"
        }
      }
    },
    "Cmd_Role_GetCardInfo_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "iRoleId": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "iZoneId": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetCardInfo_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "stBaseInfo": {
          "id": 0,
          "type": "FriendBaseInfo",
          "default": "nil"
        },
        "stNameCard": {
          "id": 1,
          "type": "FriendNameCard",
          "default": "nil"
        },
        "stIntimacyInfo": {
          "id": 2,
          "type": "CmdSocialDataIntimacyInfo",
          "default": "nil"
        },
        "stTeamInfo": {
          "id": 3,
          "type": "CmdSocialDataTeamInfo",
          "default": "nil"
        },
        "stSeasonAchieveInfo": {
          "id": 4,
          "type": "CmdSocialDataAchieveInfo",
          "default": "nil"
        },
        "vCardPhotos": {
          "id": 6,
          "type": "SdpVector",
          "default": "nil"
        },
        "iStarVipExpireTime": {
          "id": 7,
          "type": 8,
          "default": 0
        },
        "vIdentityModuleList": {
          "id": 9,
          "type": "SdpVector",
          "default": "nil"
        },
        "iBattleDataSeasonType": {
          "id": 10,
          "type": 8,
          "default": 0
        },
        "stCardMedal": {
          "id": 11,
          "type": "CmdCardMedalInfo",
          "default": "nil"
        },
        "stCardCollection": {
          "id": 12,
          "type": "CmdCardCollectionInfo",
          "default": "nil"
        },
        "vCardAchieveShow": {
          "id": 13,
          "type": "SdpVector",
          "default": "nil"
        },
        "stCardLive": {
          "id": 14,
          "type": "CmdCardLiveInfo",
          "default": "nil"
        },
        "stCardSocial": {
          "id": 15,
          "type": "CmdCardSocialInfo",
          "default": "nil"
        },
        "mCardBattleData": {
          "id": 17,
          "type": "SdpMap",
          "default": "nil"
        },
        "stCardModelInfo": {
          "id": 18,
          "type": "CardModelInfo",
          "default": "nil"
        },
        "stAllPlayerMatchInfo": {
          "id": 19,
          "type": "FriendAllPlayerMatchInfo",
          "default": "nil"
        },
        "iAllPlayerTeamMatchRank": {
          "id": 20,
          "type": 8,
          "default": 0
        },
        "iSingleLvGetTimes": {
          "id": 21,
          "type": 8,
          "default": 0
        },
        "stProfileHlDetail": {
          "id": 22,
          "type": "ProfileHighlightDetail",
          "default": "nil"
        },
        "iProfileHlLikeState": {
          "id": 23,
          "type": 8,
          "default": 0
        },
        "iWCNum": {
          "id": 24,
          "type": 8,
          "default": 0
        },
        "iFCNum": {
          "id": 25,
          "type": 8,
          "default": 0
        },
        "vProfileHlEmojiList": {
          "id": 26,
          "type": "SdpVector",
          "default": "nil"
        },
        "iProfileHlEmoji": {
          "id": 27,
          "type": 7,
          "default": 0
        },
        "bShowProfileHlCount": {
          "id": 28,
          "type": 1,
          "default": "false"
        },
        "mCardBattleDataNew": {
          "id": 29,
          "type": "SdpMap",
          "default": "nil"
        },
        "iIdentityCardBattleDataRankType": {
          "id": 30,
          "type": 8,
          "default": 0
        },
        "stIdentityCardFavorHero": {
          "id": 31,
          "type": "HeroBattleDataNew",
          "default": "nil"
        },
        "vRecentHero": {
          "id": 32,
          "type": "SdpVector",
          "default": "nil"
        }
      }
    },
    "Cmd_Role_GetPersonalCardList_CS": {
      "file": "08255.luac.lua",
      "fields": {}
    },
    "Cmd_Role_GetPersonalCardList_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "vPersonalCardList": {
          "id": 0,
          "type": "SdpVector",
          "default": "nil"
        },
        "iCurPersonalCardId": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetBaseInfo_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetBaseInfo_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "stBase": {
          "id": 0,
          "type": "PlayerBaseInfo",
          "default": "nil"
        }
      }
    },
    "Cmd_BatchGetRoleBaseInfo_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "vRoleKey": {
          "id": 0,
          "type": "SdpVector",
          "default": "nil"
        }
      }
    },
    "Cmd_BatchGetRoleBaseInfo_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "vFriendBaseInfo": {
          "id": 0,
          "type": "SdpVector",
          "default": "nil"
        }
      }
    },
    "Cmd_Role_GetPlayerCardInfo_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "mapBattleDataByType": {
          "id": 0,
          "type": "SdpMap",
          "default": "nil"
        },
        "stIdentityCardFavorHero": {
          "id": 1,
          "type": "HeroBattleDataNew",
          "default": "nil"
        }
      }
    },
    "CmdPersonalCardData": {
      "file": "08255.luac.lua",
      "fields": {
        "iPersonalCardId": {
          "id": 0,
          "type": 8,
          "default": 0
        },
        "iDeadline": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetRoleStatus_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "iRoleType": {
          "id": 0,
          "type": 8,
          "default": 0
        },
        "vRoleKey": {
          "id": 1,
          "type": "SdpVector",
          "default": "nil"
        }
      }
    },
    "Cmd_Role_GetRoleStatus_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "iRoleType": {
          "id": 0,
          "type": 8,
          "default": 0
        },
        "iNextTime": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "bInCD": {
          "id": 2,
          "type": 1,
          "default": "false"
        },
        "vRoleStatus": {
          "id": 5,
          "type": "SdpVector",
          "default": "nil"
        }
      }
    },
    "CmdRoleStatus": {
      "file": "08255.luac.lua",
      "fields": {
        "stKey": {
          "id": 0,
          "type": "CmdRoleKey",
          "default": "nil"
        },
        "iStatus": {
          "id": 1,
          "type": 8,
          "default": 0
        }
      }
    },
    "CmdRoleKey": {
      "file": "08253.luac.lua",
      "fields": {
        "iZoneId": {
          "id": 0,
          "type": 8,
          "default": 0
        },
        "iRoleUId": {
          "id": 1,
          "type": 10,
          "default": "0"
        }
      }
    },
    "Cmd_Friend_FindFriends_CS": {
      "file": "08255.luac.lua",
      "fields": {
        "sName": {
          "id": 0,
          "type": 13,
          "default": ""
        },
        "ulUid": {
          "id": 1,
          "type": 10,
          "default": "0"
        }
      }
    },
    "Cmd_Friend_FindFriends_SC": {
      "file": "08255.luac.lua",
      "fields": {
        "vecFriends": {
          "id": 0,
          "type": "SdpVector",
          "default": "nil"
        }
      }
    },
    "Cmd_Friend_Search_Conditionally_CS": {
      "file": "08256.luac.lua",
      "fields": {
        "iPageIdx": {
          "id": 0,
          "type": 8,
          "default": 0
        },
        "iCondGender": {
          "id": 1,
          "type": 7,
          "default": 0
        },
        "iCondRank": {
          "id": 2,
          "type": 7,
          "default": 0
        },
        "iCondFirstCareer": {
          "id": 3,
          "type": 7,
          "default": 0
        },
        "iCondSecondCareer": {
          "id": 4,
          "type": 7,
          "default": 0
        },
        "sCondCityGeoID": {
          "id": 5,
          "type": 13,
          "default": ""
        }
      }
    },
    "Cmd_Friend_Search_Conditionally_SC": {
      "file": "08256.luac.lua",
      "fields": {
        "iPageIdx": {
          "id": 0,
          "type": 8,
          "default": 0
        },
        "vSearchRole": {
          "id": 1,
          "type": "SdpVector",
          "default": "nil"
        }
      }
    },
    "Cmd_Role_GetVisitorList_CS": {
      "file": "08256.luac.lua",
      "fields": {
        "iClientParam": {
          "id": 0,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetVisitorList_SC": {
      "file": "08256.luac.lua",
      "fields": {
        "vVistors": {
          "id": 0,
          "type": "SdpVector",
          "default": "nil"
        },
        "iTotalVisitor": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "iTodayVisitor": {
          "id": 2,
          "type": 8,
          "default": 0
        },
        "iClientParam": {
          "id": 3,
          "type": 8,
          "default": 0
        }
      }
    },
    "CmdVisitorInfo": {
      "file": "08256.luac.lua",
      "fields": {
        "stFriendSimple": {
          "id": 0,
          "type": "CmdFriendSimpleInfo",
          "default": "nil"
        },
        "bBPFriend": {
          "id": 1,
          "type": 1,
          "default": "false"
        },
        "iVisitTime": {
          "id": 2,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Role_GetLikerList_CS": {
      "file": "08256.luac.lua",
      "fields": {}
    },
    "Cmd_Role_GetLikerList_SC": {
      "file": "08256.luac.lua",
      "fields": {
        "vLikerList": {
          "id": 0,
          "type": "SdpVector",
          "default": "nil"
        },
        "iTotalLikeNum": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "iTodayLikeNum": {
          "id": 2,
          "type": 8,
          "default": 0
        }
      }
    },
    "CmdLikerInfo": {
      "file": "08256.luac.lua",
      "fields": {
        "stFriendSimple": {
          "id": 0,
          "type": "CmdFriendSimpleInfo",
          "default": "nil"
        },
        "bBPFriend": {
          "id": 1,
          "type": 1,
          "default": "false"
        },
        "iLikeTime": {
          "id": 2,
          "type": 8,
          "default": 0
        },
        "iLikeNum": {
          "id": 3,
          "type": 8,
          "default": 0
        },
        "iLikeSource": {
          "id": 4,
          "type": 8,
          "default": 0
        }
      }
    },
    "FriendBaseInfo": {
      "file": "08253.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "sName": {
          "id": 2,
          "type": 13,
          "default": ""
        },
        "uiLevel": {
          "id": 3,
          "type": 8,
          "default": 0
        },
        "uiFaceId": {
          "id": 4,
          "type": 8,
          "default": 0
        },
        "uiLastLoginTime": {
          "id": 5,
          "type": 8,
          "default": 0
        },
        "uiStatus": {
          "id": 6,
          "type": 8,
          "default": 0
        },
        "uiAchieveScore": {
          "id": 7,
          "type": 8,
          "default": 0
        },
        "uiRankLevel": {
          "id": 8,
          "type": 8,
          "default": 0
        },
        "uiPVPRank": {
          "id": 9,
          "type": 8,
          "default": 0
        },
        "uiType": {
          "id": 10,
          "type": 8,
          "default": 0
        },
        "mapChats": {
          "id": 11,
          "type": "SdpMap",
          "default": "nil"
        },
        "sFBId": {
          "id": 12,
          "type": 13,
          "default": ""
        },
        "sClientVersion": {
          "id": 13,
          "type": 13,
          "default": ""
        },
        "iFaceBorderId": {
          "id": 14,
          "type": 8,
          "default": 0
        },
        "uiNationality": {
          "id": 15,
          "type": 8,
          "default": 0
        },
        "sFacePath": {
          "id": 16,
          "type": 13,
          "default": ""
        },
        "iPVPVictoryScore": {
          "id": 17,
          "type": 8,
          "default": 0
        },
        "iPVPVictoryTimes": {
          "id": 18,
          "type": 8,
          "default": 0
        },
        "mHeroMMR": {
          "id": 19,
          "type": "SdpMap",
          "default": "nil"
        },
        "bStarVip": {
          "id": 20,
          "type": 1,
          "default": "false"
        },
        "iPopularityVal": {
          "id": 21,
          "type": 8,
          "default": 0
        },
        "ulBattleId": {
          "id": 22,
          "type": 10,
          "default": "0"
        },
        "uiBattleBeginTime": {
          "id": 23,
          "type": 8,
          "default": 0
        },
        "sLiveTitle": {
          "id": 24,
          "type": 13,
          "default": ""
        },
        "uiBeFriendTime": {
          "id": 25,
          "type": 8,
          "default": 0
        },
        "uiLiveGiftVal": {
          "id": 26,
          "type": 8,
          "default": 0
        },
        "uiGender": {
          "id": 27,
          "type": 8,
          "default": 0
        },
        "uiWatcherNum": {
          "id": 28,
          "type": 8,
          "default": 0
        },
        "sFBName": {
          "id": 29,
          "type": 13,
          "default": ""
        },
        "sTeamName": {
          "id": 30,
          "type": 13,
          "default": ""
        },
        "sTeamSimpleName": {
          "id": 31,
          "type": 13,
          "default": ""
        },
        "iCertify": {
          "id": 32,
          "type": 8,
          "default": 0
        },
        "strBannerPicPath": {
          "id": 33,
          "type": 13,
          "default": ""
        },
        "iLiveHotPoint": {
          "id": 34,
          "type": 8,
          "default": 0
        },
        "bLiveOpenAuth": {
          "id": 35,
          "type": 1,
          "default": "false"
        },
        "bLiveOpen": {
          "id": 36,
          "type": 1,
          "default": "false"
        },
        "uiUseHeroId": {
          "id": 37,
          "type": 8,
          "default": 0
        },
        "uiUseHeroRank": {
          "id": 38,
          "type": 8,
          "default": 0
        },
        "bLiveVoiceOpen": {
          "id": 39,
          "type": 1,
          "default": "false"
        },
        "iLeagueWCTime": {
          "id": 40,
          "type": 8,
          "default": 0
        },
        "bLeagueFC": {
          "id": 41,
          "type": 1,
          "default": "false"
        },
        "iLastUploadPhotoTime": {
          "id": 42,
          "type": 8,
          "default": 0
        },
        "iMPLCertifyTime": {
          "id": 43,
          "type": 8,
          "default": 0
        },
        "iLivingType": {
          "id": 44,
          "type": 8,
          "default": 0
        },
        "mFriendDynamicInfo": {
          "id": 45,
          "type": "SdpMap",
          "default": "nil"
        },
        "iMythPoint": {
          "id": 46,
          "type": 8,
          "default": 0
        },
        "bMythEvaled": {
          "id": 47,
          "type": 1,
          "default": "false"
        },
        "uiLiveLevel": {
          "id": 48,
          "type": 8,
          "default": 0
        },
        "iStarVipScore": {
          "id": 49,
          "type": 8,
          "default": 0
        },
        "iStarVipScoreExpired": {
          "id": 50,
          "type": 8,
          "default": 0
        },
        "iStarVipBuyMonthExpired": {
          "id": 51,
          "type": 8,
          "default": 0
        },
        "uiMagicChessSeasonID": {
          "id": 60,
          "type": 8,
          "default": 0
        },
        "uiMagicChessCupNum": {
          "id": 61,
          "type": 8,
          "default": 0
        },
        "uiMagicChessRankID": {
          "id": 62,
          "type": 8,
          "default": 0
        },
        "uiDefenceRankId": {
          "id": 65,
          "type": 8,
          "default": 0
        },
        "uiDefenceEloScore": {
          "id": 66,
          "type": 8,
          "default": 0
        },
        "bHasBindAccount": {
          "id": 67,
          "type": 8,
          "default": 0
        },
        "uiDefenceRankIDMax": {
          "id": 68,
          "type": 8,
          "default": 0
        },
        "uiDefenceRankScoreMax": {
          "id": 69,
          "type": 8,
          "default": 0
        },
        "vLBSLocation": {
          "id": 71,
          "type": "SdpVector",
          "default": "nil"
        },
        "bCertifiedLive": {
          "id": 72,
          "type": 1,
          "default": "false"
        },
        "mSocialInfo": {
          "id": 74,
          "type": "SdpMap",
          "default": "nil"
        },
        "bDirectNotify": {
          "id": 75,
          "type": 1,
          "default": "false"
        },
        "stFriendBattleData": {
          "id": 76,
          "type": "FriendBattleData",
          "default": "nil"
        },
        "iLastReadChatTime": {
          "id": 77,
          "type": 8,
          "default": 0
        },
        "iSelfLastReadChatTime": {
          "id": 78,
          "type": 8,
          "default": 0
        },
        "uiArenaRankID": {
          "id": 79,
          "type": 8,
          "default": 0
        },
        "uiArenaCupNum": {
          "id": 80,
          "type": 8,
          "default": 0
        },
        "iBattleNum": {
          "id": 81,
          "type": 8,
          "default": 0
        },
        "iBattleWinNum": {
          "id": 82,
          "type": 8,
          "default": 0
        },
        "iSkinNum": {
          "id": 83,
          "type": 8,
          "default": 0
        },
        "iLastUpdateTime": {
          "id": 85,
          "type": 8,
          "default": 0
        },
        "bFocusSimpleInfo": {
          "id": 86,
          "type": 1,
          "default": "false"
        },
        "sThisLoginCountry": {
          "id": 87,
          "type": 13,
          "default": ""
        },
        "iLastBulkActivityId": {
          "id": 88,
          "type": 8,
          "default": 0
        },
        "iContinueBuyStarVipCount": {
          "id": 89,
          "type": 8,
          "default": 0
        },
        "iDayBreakWinNum": {
          "id": 90,
          "type": 8,
          "default": 0
        },
        "vMostUseHeroIds": {
          "id": 91,
          "type": "SdpVector",
          "default": "nil"
        },
        "stCurTitle": {
          "id": 92,
          "type": "CmdTitle",
          "default": "nil"
        },
        "mapChatsNew": {
          "id": 93,
          "type": "SdpMap",
          "default": "nil"
        },
        "bFlowBack": {
          "id": 94,
          "type": 1,
          "default": "false"
        },
        "iHistoryMaxRankId": {
          "id": 95,
          "type": 8,
          "default": 0
        },
        "vGameGalleryList": {
          "id": 96,
          "type": "SdpVector",
          "default": "nil"
        },
        "sCreateRoleCountry": {
          "id": 97,
          "type": 13,
          "default": ""
        },
        "stChatExtParam": {
          "id": 98,
          "type": "ChatExParam",
          "default": "nil"
        },
        "dLBSLastGeoLat": {
          "id": 99,
          "type": 12,
          "default": 0
        },
        "dLBSLastGeoLng": {
          "id": 100,
          "type": 12,
          "default": 0
        },
        "bHasLBS": {
          "id": 101,
          "type": 1,
          "default": "false"
        },
        "bCloseReqAddFriend": {
          "id": 102,
          "type": 1,
          "default": "false"
        },
        "iOverDriveWinCnt": {
          "id": 103,
          "type": 8,
          "default": 0
        },
        "uiCustomMapEditorCreateRoomTimes": {
          "id": 104,
          "type": 8,
          "default": 0
        },
        "uiCustomMapEditorTakePartInTimes": {
          "id": 105,
          "type": 8,
          "default": 0
        },
        "iSource": {
          "id": 106,
          "type": 8,
          "default": 0
        },
        "iRecommendTag": {
          "id": 107,
          "type": 8,
          "default": 0
        },
        "iPersonalCardId": {
          "id": 108,
          "type": 8,
          "default": 0
        },
        "stRecommendLabel": {
          "id": 109,
          "type": "FriendRecommendLabel",
          "default": "nil"
        },
        "stCn": {
          "id": 110,
          "type": "FriendBaseInfoCn",
          "default": "nil"
        },
        "mOneKeyAskHelpTs": {
          "id": 111,
          "type": "SdpMap",
          "default": "nil"
        },
        "iBattlePVPType": {
          "id": 112,
          "type": 8,
          "default": 0
        },
        "bIsVP": {
          "id": 113,
          "type": 1,
          "default": "false"
        },
        "iStatusVersion": {
          "id": 114,
          "type": 8,
          "default": 0
        },
        "mABTestTag": {
          "id": 115,
          "type": "SdpMap",
          "default": "nil"
        },
        "iCommanderID": {
          "id": 116,
          "type": 8,
          "default": 0
        },
        "bRankReview": {
          "id": 117,
          "type": 1,
          "default": "false"
        },
        "mMostUseHero": {
          "id": 118,
          "type": "SdpMap",
          "default": "nil"
        },
        "bTagedBackOf2022": {
          "id": 119,
          "type": 1,
          "default": "false"
        },
        "bRankReviewCanMakeTeam": {
          "id": 120,
          "type": 1,
          "default": "false"
        },
        "iNameShowType": {
          "id": 121,
          "type": 8,
          "default": 0
        },
        "iPersonalCardDeadline": {
          "id": 122,
          "type": 8,
          "default": 0
        },
        "uiUseHeroHighestMMR": {
          "id": 126,
          "type": 8,
          "default": 0
        },
        "stFriendBlackBattleList": {
          "id": 127,
          "type": "FriendBlackBattleList",
          "default": "nil"
        },
        "stPresellNewData": {
          "id": 128,
          "type": "PresellNewData",
          "default": "nil"
        },
        "iTeamId": {
          "id": 130,
          "type": 10,
          "default": "0"
        },
        "iProPlayerCompetitionId": {
          "id": 131,
          "type": 8,
          "default": 0
        },
        "bForbidRecomInvite": {
          "id": 132,
          "type": 1,
          "default": "false"
        },
        "stFriendBirthday": {
          "id": 133,
          "type": "FriendBirthday",
          "default": "nil"
        },
        "stAllPlayerMatchInfo": {
          "id": 135,
          "type": "FriendAllPlayerMatchInfo",
          "default": "nil"
        },
        "stFriendCollection": {
          "id": 136,
          "type": "FriendCollection",
          "default": "nil"
        },
        "stRoadLevel": {
          "id": 137,
          "type": "CmdHeroCultivateRoadShow",
          "default": "nil"
        },
        "iFiveRankBattleTimes": {
          "id": 138,
          "type": 8,
          "default": 0
        },
        "bOpenSubRankID": {
          "id": 139,
          "type": 1,
          "default": "false"
        },
        "iSubRankID": {
          "id": 140,
          "type": 8,
          "default": 0
        },
        "vMiniGameLevel": {
          "id": 141,
          "type": "SdpVector",
          "default": "nil"
        },
        "bHasDownloadMCApp": {
          "id": 142,
          "type": 1,
          "default": "false"
        },
        "vMiniGameCreateLevel": {
          "id": 143,
          "type": "SdpVector",
          "default": "nil"
        },
        "iProPlayerExpireTime": {
          "id": 144,
          "type": 8,
          "default": 0
        },
        "stFriendArenaMatchInfo": {
          "id": 145,
          "type": "FriendArenaMatchInfo",
          "default": "nil"
        },
        "bOpenFiveRankNotLimit": {
          "id": 146,
          "type": 1,
          "default": "false"
        },
        "iFlowBackExpireTime": {
          "id": 147,
          "type": 8,
          "default": 0
        },
        "iRoleFightPowerValue": {
          "id": 148,
          "type": 9,
          "default": "0"
        },
        "bRoleFightPowerOpen": {
          "id": 149,
          "type": 1,
          "default": "false"
        },
        "stFriendLaneMatchInfo": {
          "id": 150,
          "type": "FriendLaneMatchInfo",
          "default": "nil"
        },
        "iBoolHolder": {
          "id": 151,
          "type": 10,
          "default": "0"
        },
        "mActFriendData": {
          "id": 152,
          "type": "SdpMap",
          "default": "nil"
        },
        "sEmergencyInfo": {
          "id": 153,
          "type": 13,
          "default": ""
        },
        "vShareSkinIdList": {
          "id": 154,
          "type": "SdpVector",
          "default": "nil"
        },
        "iAchievementStyleBoardId": {
          "id": 155,
          "type": 8,
          "default": 0
        },
        "iAchievementStyleBoardDeadline": {
          "id": 156,
          "type": 8,
          "default": 0
        },
        "stFriendAchieve": {
          "id": 157,
          "type": "FriendAchieve",
          "default": "nil"
        },
        "stTeamMROInfo": {
          "id": 158,
          "type": "PlayerTeamMROInfo",
          "default": "nil"
        },
        "bPersistentLiveRoom": {
          "id": 159,
          "type": 1,
          "default": "false"
        },
        "sLiveRoomPhoto": {
          "id": 160,
          "type": 13,
          "default": ""
        },
        "iLiveWatchNum": {
          "id": 161,
          "type": 8,
          "default": 0
        },
        "iLivePopularity": {
          "id": 162,
          "type": 8,
          "default": 0
        },
        "bAcrossRankNotLimit": {
          "id": 163,
          "type": 1,
          "default": "false"
        },
        "iAcrossRankBattleTimes": {
          "id": 164,
          "type": 8,
          "default": 0
        },
        "uiUseHeroBattleNum": {
          "id": 165,
          "type": 8,
          "default": 0
        },
        "uiUseHeroWinNum": {
          "id": 166,
          "type": 8,
          "default": 0
        },
        "iLiveLuckyBagEndTime": {
          "id": 167,
          "type": 8,
          "default": 0
        },
        "mNinthInfo": {
          "id": 168,
          "type": "SdpMap",
          "default": "nil"
        },
        "iNinthStolenTimes": {
          "id": 169,
          "type": 8,
          "default": 0
        },
        "iNinthStolenRefreshTime": {
          "id": 170,
          "type": 8,
          "default": 0
        },
        "iLightNum": {
          "id": 171,
          "type": 8,
          "default": 0
        },
        "mActTeamId": {
          "id": 172,
          "type": "SdpMap",
          "default": "nil"
        },
        "vLBSName": {
          "id": 173,
          "type": "SdpVector",
          "default": "nil"
        },
        "sLbsCountry": {
          "id": 174,
          "type": 13,
          "default": ""
        },
        "iCollectionFirstSkinId": {
          "id": 175,
          "type": 8,
          "default": 0
        },
        "uiLogoutTime": {
          "id": 176,
          "type": 8,
          "default": 0
        },
        "iUnderseaRestaurantScore": {
          "id": 177,
          "type": 8,
          "default": 0
        },
        "iUnderseaRestaurantNormalScore": {
          "id": 178,
          "type": 8,
          "default": 0
        },
        "bHasGroup": {
          "id": 179,
          "type": 1,
          "default": "false"
        },
        "stNameDisplay": {
          "id": 180,
          "type": "ProtoNameDisplay",
          "default": "nil"
        },
        "sCustomArenaMatchRoomCode": {
          "id": 181,
          "type": 13,
          "default": ""
        },
        "iCustomArenaMatchRoomCodeExpireAt": {
          "id": 182,
          "type": 8,
          "default": 0
        },
        "stWearInfo": {
          "id": 183,
          "type": "PlayerWearInfo",
          "default": "nil"
        }
      }
    },
    "PlayerBaseInfo": {
      "file": "08253.luac.lua",
      "fields": {
        "ulUid": {
          "id": 0,
          "type": 10,
          "default": "0"
        },
        "uiSvrId": {
          "id": 1,
          "type": 8,
          "default": 0
        },
        "sName": {
          "id": 2,
          "type": 13,
          "default": ""
        },
        "uiLevel": {
          "id": 3,
          "type": 8,
          "default": 0
        },
        "uiFaceId": {
          "id": 4,
          "type": 8,
          "default": 0
        },
        "uiNationality": {
          "id": 5,
          "type": 8,
          "default": 0
        },
        "uiRankLevel": {
          "id": 6,
          "type": 8,
          "default": 0
        },
        "uiLastLoginTime": {
          "id": 7,
          "type": 8,
          "default": 0
        },
        "uiAchieveScore": {
          "id": 8,
          "type": 8,
          "default": 0
        },
        "uiHeroNum": {
          "id": 9,
          "type": 8,
          "default": 0
        },
        "uiHeroSkinNum": {
          "id": 10,
          "type": 8,
          "default": 0
        },
        "uiPVPRank": {
          "id": 11,
          "type": 8,
          "default": 0
        },
        "sClientVersion": {
          "id": 12,
          "type": 13,
          "default": ""
        },
        "iFaceBorderId": {
          "id": 13,
          "type": 8,
          "default": 0
        },
        "sFacePath": {
          "id": 14,
          "type": 13,
          "default": ""
        },
        "uiStatus": {
          "id": 15,
          "type": 8,
          "default": 0
        },
        "vSkins": {
          "id": 16,
          "type": "SdpVector",
          "default": "nil"
        },
        "uiHistoryRankLevel": {
          "id": 17,
          "type": 8,
          "default": 0
        },
        "uiGender": {
          "id": 18,
          "type": 8,
          "default": 0
        },
        "iPVPVictoryScore": {
          "id": 30,
          "type": 8,
          "default": 0
        },
        "iPVPVictoryTimes": {
          "id": 31,
          "type": 8,
          "default": 0
        },
        "mHeroMMR": {
          "id": 32,
          "type": "SdpMap",
          "default": "nil"
        },
        "iGlobalRankId": {
          "id": 33,
          "type": 8,
          "default": 0
        },
        "iGameSvrRankId": {
          "id": 34,
          "type": 8,
          "default": 0
        },
        "iGlobalRankIdLastSeason": {
          "id": 35,
          "type": 8,
          "default": 0
        },
        "iLivePopular": {
          "id": 36,
          "type": 8,
          "default": 0
        },
        "iLiveFans": {
          "id": 37,
          "type": 8,
          "default": 0
        },
        "uiWatcherNum": {
          "id": 38,
          "type": 8,
          "default": 0
        },
        "sTeamName": {
          "id": 40,
          "type": 13,
          "default": ""
        },
        "sTeamSimpleName": {
          "id": 41,
          "type": 13,
          "default": ""
        },
        "iCertify": {
          "id": 42,
          "type": 8,
          "default": 0
        },
        "iTeamId": {
          "id": 43,
          "type": 10,
          "default": "0"
        },
        "bLiveOpenAuth": {
          "id": 44,
          "type": 1,
          "default": "false"
        },
        "bLiveOpen": {
          "id": 45,
          "type": 1,
          "default": "false"
        },
        "sSign": {
          "id": 46,
          "type": 13,
          "default": ""
        },
        "vMedal": {
          "id": 47,
          "type": "SdpVector",
          "default": "nil"
        },
        "mapCrestLevel": {
          "id": 48,
          "type": "SdpMap",
          "default": "nil"
        },
        "vVisitors": {
          "id": 49,
          "type": "SdpVector",
          "default": "nil"
        },
        "stCurTitle": {
          "id": 51,
          "type": "CmdTitle",
          "default": "nil"
        },
        "iMPLCertifyTime": {
          "id": 52,
          "type": 8,
          "default": 0
        },
        "iMythPoint": {
          "id": 53,
          "type": 8,
          "default": 0
        },
        "bMythEvaled": {
          "id": 54,
          "type": 1,
          "default": "false"
        },
        "iHistoryMythPoint": {
          "id": 55,
          "type": 8,
          "default": 0
        },
        "uiMagicChessSeasonID": {
          "id": 60,
          "type": 8,
          "default": 0
        },
        "uiMagicChessCupNum": {
          "id": 61,
          "type": 8,
          "default": 0
        },
        "uiMagicChessRankID": {
          "id": 62,
          "type": 8,
          "default": 0
        },
        "uiMagicChessCupNumMax": {
          "id": 63,
          "type": 8,
          "default": 0
        },
        "uiMagicChessRankIDMax": {
          "id": 64,
          "type": 8,
          "default": 0
        },
        "uiDefenceRankId": {
          "id": 65,
          "type": 8,
          "default": 0
        },
        "uiDefenceEloScore": {
          "id": 66,
          "type": 8,
          "default": 0
        },
        "uiDefenceRankIDMax": {
          "id": 67,
          "type": 8,
          "default": 0
        },
        "uiDefenceRankScoreMax": {
          "id": 68,
          "type": 8,
          "default": 0
        },
        "bCertifiedLive": {
          "id": 69,
          "type": 1,
          "default": "false"
        },
        "mSocialInfo": {
          "id": 71,
          "type": "SdpMap",
          "default": "nil"
        },
        "uiMagicChessMagicBeanScore": {
          "id": 75,
          "type": 8,
          "default": 0
        },
        "uiLastBattleHighAccuracyScore": {
          "id": 76,
          "type": 8,
          "default": 0
        },
        "uiArenaCupNum": {
          "id": 77,
          "type": 8,
          "default": 0
        },
        "uiArenaRankID": {
          "id": 78,
          "type": 8,
          "default": 0
        },
        "iDayBreakWinNum": {
          "id": 79,
          "type": 8,
          "default": 0
        },
        "iPartyTitle": {
          "id": 80,
          "type": 8,
          "default": 0
        },
        "uiCustomMapEditorCreateRoomTimes": {
          "id": 81,
          "type": 8,
          "default": 0
        },
        "uiCustomMapEditorTakePartInTimes": {
          "id": 82,
          "type": 8,
          "default": 0
        },
        "iPersonalCardId": {
          "id": 83,
          "type": 8,
          "default": 0
        },
        "bRankReview": {
          "id": 84,
          "type": 1,
          "default": "false"
        },
        "bTagedBackOf2022": {
          "id": 85,
          "type": 1,
          "default": "false"
        },
        "bRankReviewCanMakeTeam": {
          "id": 86,
          "type": 1,
          "default": "false"
        },
        "iNameShowType": {
          "id": 87,
          "type": 8,
          "default": 0
        },
        "iPersonalCardDeadline": {
          "id": 88,
          "type": 8,
          "default": 0
        },
        "iProPlayerCompetitionId": {
          "id": 89,
          "type": 8,
          "default": 0
        },
        "iTeamExp": {
          "id": 90,
          "type": 8,
          "default": 0
        },
        "iOverDriveWinCnt": {
          "id": 91,
          "type": 8,
          "default": 0
        },
        "stPlayerBirthday": {
          "id": 92,
          "type": "PlayerBirthday",
          "default": "nil"
        },
        "iMatchVersion": {
          "id": 93,
          "type": 8,
          "default": 0
        },
        "stAllPlayerMatchInfo": {
          "id": 95,
          "type": "FriendAllPlayerMatchInfo",
          "default": "nil"
        },
        "stPlayerCollection": {
          "id": 96,
          "type": "PlayerCollection",
          "default": "nil"
        },
        "stRoadLevel": {
          "id": 97,
          "type": "CmdHeroCultivateRoadShow",
          "default": "nil"
        },
        "bOpenSubRankID": {
          "id": 98,
          "type": 1,
          "default": "false"
        },
        "iSubRankID": {
          "id": 99,
          "type": 8,
          "default": 0
        },
        "m_uiHistorySubRankID": {
          "id": 100,
          "type": 8,
          "default": 0
        },
        "iFlowBackType": {
          "id": 101,
          "type": 8,
          "default": 0
        },
        "iRoleFightPowerValue": {
          "id": 102,
          "type": 9,
          "default": "0"
        },
        "bRoleFightPowerOpen": {
          "id": 103,
          "type": 1,
          "default": "false"
        },
        "stPlayerAchieve": {
          "id": 104,
          "type": "PlayerAchieve",
          "default": "nil"
        },
        "stNameDisplay": {
          "id": 105,
          "type": "ProtoNameDisplay",
          "default": "nil"
        },
        "stWearInfo": {
          "id": 106,
          "type": "PlayerWearInfo",
          "default": "nil"
        },
        "stCn": {
          "id": 200,
          "type": "PlayerBaseInfoCn",
          "default": "nil"
        }
      }
    },
    "RoleGetPlayerBaseInfoCnRsp": {
      "file": "08256.luac.lua",
      "fields": {
        "sBytedanceOpenId": {
          "id": 0,
          "type": 13,
          "default": ""
        },
        "bDouYinCardSwitch": {
          "id": 1,
          "type": 1,
          "default": "false"
        },
        "sDouYinOpenId": {
          "id": 2,
          "type": 13,
          "default": ""
        },
        "iChannelId": {
          "id": 3,
          "type": 8,
          "default": 0
        },
        "iLineId": {
          "id": 4,
          "type": 8,
          "default": 0
        },
        "bShowChannel": {
          "id": 5,
          "type": 1,
          "default": "false"
        },
        "sChannelName": {
          "id": 6,
          "type": 13,
          "default": ""
        },
        "iGuildId": {
          "id": 7,
          "type": 8,
          "default": 0
        },
        "bFriendTeamInvite": {
          "id": 8,
          "type": 1,
          "default": "false"
        },
        "sDouYinAvatarLargerUrl": {
          "id": 9,
          "type": 13,
          "default": ""
        },
        "stRoleCard": {
          "id": 10,
          "type": "RoleCardSetinfo",
          "default": "nil"
        },
        "vMostUseHeroIds": {
          "id": 11,
          "type": "SdpVector",
          "default": "nil"
        },
        "stHeroAuxiliaryData": {
          "id": 12,
          "type": "HeroAuxiliaryData",
          "default": "nil"
        },
        "bOpenTitleHideSwitch": {
          "id": 13,
          "type": 1,
          "default": "false"
        },
        "stRecommendLabel": {
          "id": 14,
          "type": "RecommendLabel",
          "default": "nil"
        },
        "vLBSGID": {
          "id": 15,
          "type": "SdpVector",
          "default": "nil"
        },
        "iDiamondVIPLevel": {
          "id": 16,
          "type": 8,
          "default": 0
        },
        "iRoleCardShowType": {
          "id": 17,
          "type": 8,
          "default": 0
        },
        "sThisLoginChannel": {
          "id": 18,
          "type": 13,
          "default": ""
        },
        "iVisitingCardBorder": {
          "id": 19,
          "type": 8,
          "default": 0
        },
        "stDouyinLabel": {
          "id": 20,
          "type": "DouyinLabelDataCn",
          "default": "nil"
        },
        "iCurWinStreakNum": {
          "id": 21,
          "type": 8,
          "default": 0
        },
        "bOpenLBSHideSwitch": {
          "id": 22,
          "type": 1,
          "default": "false"
        },
        "bHideDiamondVipBadge": {
          "id": 23,
          "type": 1,
          "default": "false"
        }
      }
    },
    "RoleFriendBaseInfoCnReq": {
      "file": "08256.luac.lua",
      "fields": {
        "iFrom": {
          "id": 0,
          "type": 8,
          "default": 0
        }
      }
    },
    "RoleFriendBaseInfoCnRsp": {
      "file": "08256.luac.lua",
      "fields": {
        "iFrom": {
          "id": 0,
          "type": 8,
          "default": 0
        }
      }
    },
    "Cmd_Login_Auth_CS": {
      "file": "08258.luac.lua",
      "fields": {
        "sAccountName": {
          "id": 0,
          "type": "13",
          "default": "\"\""
        },
        "sAuthKey": {
          "id": 1,
          "type": "13",
          "default": "\"\""
        },
        "sClientVersion": {
          "id": 2,
          "type": "13",
          "default": "\"\""
        },
        "sChannel": {
          "id": 3,
          "type": "13",
          "default": "\"\""
        },
        "sOSLanguage": {
          "id": 4,
          "type": "13",
          "default": "\"\""
        },
        "iOSType": {
          "id": 5,
          "type": "8",
          "default": "0"
        },
        "mMiscData": {
          "id": 6,
          "type": "SdpMap",
          "default": "13"
        },
        "iLocalZoneId": {
          "id": 7,
          "type": "8",
          "default": "0"
        },
        "iRegionId": {
          "id": 8,
          "type": "8",
          "default": "0"
        },
        "sCountry": {
          "id": 9,
          "type": "13",
          "default": "\"\""
        },
        "sUnityVersion": {
          "id": 13,
          "type": "13",
          "default": "\"\""
        },
        "sDeviceInfo": {
          "id": 14,
          "type": "13",
          "default": "\"\""
        },
        "iSwitchVersion": {
          "id": 25,
          "type": "8",
          "default": "0"
        },
        "sLoginAccToken": {
          "id": 26,
          "type": "13",
          "default": "\"\""
        },
        "iLoginId": {
          "id": 28,
          "type": "8",
          "default": "0"
        },
        "iClientTransferSource": {
          "id": 29,
          "type": "8",
          "default": "0"
        },
        "sAppUuid": {
          "id": 36,
          "type": "13",
          "default": "\"\""
        },
        "sAppClickId": {
          "id": 37,
          "type": "13",
          "default": "\"\""
        },
        "iMagic": {
          "id": 38,
          "type": "8",
          "default": "0"
        },
        "mNetEaseVerify": {
          "id": 40,
          "type": "SdpMap",
          "default": "13"
        },
        "bNetEaseVerifyPass": {
          "id": 41,
          "type": "1",
          "default": "false"
        },
        "sInitInfo": {
          "id": 42,
          "type": "13",
          "default": "\"\""
        },
        "iSrcAppType": {
          "id": 43,
          "type": "8",
          "default": "0"
        },
        "iDeviceLevel": {
          "id": 44,
          "type": "8",
          "default": "0"
        },
        "bForceCreateAccount": {
          "id": 45,
          "type": "1",
          "default": "false"
        }
      }
    },
    "Cmd_Login_Auth_SC": {
      "file": "08258.luac.lua",
      "fields": {
        "iAccountId": {
          "id": 0,
          "type": "10",
          "default": "\"0\""
        },
        "sSessionKey": {
          "id": 1,
          "type": "13",
          "default": "\"\""
        },
        "stZone": {
          "id": 2,
          "type": "CmdZoneInfo",
          "default": "nil"
        },
        "vAccountInfo": {
          "id": 3,
          "type": "SdpVector",
          "default": "CmdAccountInfo"
        },
        "stMergingZone": {
          "id": 4,
          "type": "CmdZoneInfo",
          "default": "nil"
        },
        "stOtherRoleZone": {
          "id": 5,
          "type": "CmdZoneInfo",
          "default": "nil"
        },
        "stNewestZone": {
          "id": 6,
          "type": "CmdZoneInfo",
          "default": "nil"
        },
        "sUserIP": {
          "id": 7,
          "type": "13",
          "default": "\"\""
        },
        "sAccountName": {
          "id": 8,
          "type": "13",
          "default": "\"\""
        },
        "sCountry": {
          "id": 9,
          "type": "13",
          "default": "\"\""
        },
        "iServerTimeMS": {
          "id": 10,
          "type": "10",
          "default": "\"0\""
        },
        "bLocalZoneHasMerged": {
          "id": 11,
          "type": "1",
          "default": "false"
        },
        "bNewAccount": {
          "id": 12,
          "type": "1",
          "default": "false"
        },
        "iAccountFlag": {
          "id": 13,
          "type": "8",
          "default": "0"
        },
        "mapConfigWithIntKey": {
          "id": 25,
          "type": "SdpMap",
          "default": "8"
        },
        "sLoginAccToken": {
          "id": 26,
          "type": "13",
          "default": "\"\""
        },
        "bClearLoginAccToken": {
          "id": 29,
          "type": "1",
          "default": "false"
        },
        "iSharkResult": {
          "id": 35,
          "type": "8",
          "default": "0"
        },
        "iNetEaseResult": {
          "id": 36,
          "type": "8",
          "default": "0"
        },
        "vConsent": {
          "id": 38,
          "type": "SdpVector",
          "default": "CmdConsentRecord"
        }
      }
    },
    "Cmd_Login_GetZone_CS": {
      "file": "08258.luac.lua",
      "fields": {
        "iAccountId": {
          "id": 0,
          "type": "10",
          "default": "\"0\""
        },
        "sSessionKey": {
          "id": 1,
          "type": "13",
          "default": "\"\""
        },
        "sClientVersion": {
          "id": 2,
          "type": "13",
          "default": "\"\""
        },
        "sChannel": {
          "id": 3,
          "type": "13",
          "default": "\"\""
        },
        "iRegionId": {
          "id": 4,
          "type": "8",
          "default": "0"
        },
        "iGetType": {
          "id": 5,
          "type": "8",
          "default": "0"
        }
      }
    },
    "Cmd_Login_GetZone_SC": {
      "file": "08258.luac.lua",
      "fields": {
        "vZoneList": {
          "id": 0,
          "type": "SdpVector",
          "default": "CmdZoneInfo"
        },
        "vRoleList": {
          "id": 1,
          "type": "SdpVector",
          "default": "CmdRoleInfo"
        },
        "iRegionId": {
          "id": 2,
          "type": "8",
          "default": "0"
        }
      }
    },
    "Cmd_Login_CheckUpgrade_CS": {
      "file": "08258.luac.lua",
      "fields": {
        "iAccountId": {
          "id": 0,
          "type": "10",
          "default": "\"0\""
        },
        "sSessionKey": {
          "id": 1,
          "type": "13",
          "default": "\"\""
        },
        "sClientVersion": {
          "id": 2,
          "type": "13",
          "default": "\"\""
        },
        "iZoneId": {
          "id": 5,
          "type": "8",
          "default": "0"
        },
        "sChannel": {
          "id": 6,
          "type": "13",
          "default": "\"\""
        },
        "sCreateRoleCountry": {
          "id": 18,
          "type": "13",
          "default": "\"\""
        },
        "vABTestExpParam": {
          "id": 19,
          "type": "SdpVector",
          "default": "13"
        },
        "iLoginId": {
          "id": 21,
          "type": "8",
          "default": "0"
        },
        "iMagic": {
          "id": 22,
          "type": "8",
          "default": "0"
        },
        "iOSType": {
          "id": 23,
          "type": "8",
          "default": "0"
        },
        "bOpenFilterModuleVersion": {
          "id": 24,
          "type": "1",
          "default": "false"
        },
        "iSrcAppType": {
          "id": 25,
          "type": "8",
          "default": "0"
        },
        "sUnityVersion": {
          "id": 26,
          "type": "13",
          "default": "\"\""
        },
        "iClientDecompressionType": {
          "id": 27,
          "type": "8",
          "default": "0"
        }
      }
    },
    "Cmd_Login_CheckUpgrade_SC": {
      "file": "08258.luac.lua",
      "fields": {
        "iZoneId": {
          "id": 0,
          "type": "8",
          "default": "0"
        },
        "sConnServer": {
          "id": 1,
          "type": "13",
          "default": "\"\""
        },
        "sClientVersion": {
          "id": 2,
          "type": "13",
          "default": "\"\""
        },
        "sResPatchVersion": {
          "id": 3,
          "type": "13",
          "default": "\"\""
        },
        "sResAllVersion": {
          "id": 4,
          "type": "13",
          "default": "\"\""
        },
        "sCdnVersion": {
          "id": 5,
          "type": "13",
          "default": "\"\""
        },
        "sApkUpdateAddr": {
          "id": 6,
          "type": "13",
          "default": "\"\""
        },
        "sForceVersion": {
          "id": 7,
          "type": "13",
          "default": "\"\""
        },
        "sClientVersionMax": {
          "id": 24,
          "type": "13",
          "default": "\"\""
        },
        "sClientVersionSlowUpdate": {
          "id": 26,
          "type": "13",
          "default": "\"\""
        },
        "bFixCheckUpgrade": {
          "id": 27,
          "type": "1",
          "default": "false"
        },
        "bFinalOpenFilterModuleVersion": {
          "id": 28,
          "type": "1",
          "default": "false"
        }
      }
    },
    "Cmd_Login_GetRegion_CS": {
      "file": "08258.luac.lua",
      "fields": {}
    },
    "Cmd_Login_GetRegion_SC": {
      "file": "08258.luac.lua",
      "fields": {
        "vRegionList": {
          "id": 0,
          "type": "SdpVector",
          "default": "CmdRegionInfo"
        }
      }
    },
    "Cmd_Login_Agree_CS": {
      "file": "08258.luac.lua",
      "fields": {
        "iAccountId": {
          "id": 0,
          "type": "10",
          "default": "\"0\""
        },
        "sSessionKey": {
          "id": 1,
          "type": "13",
          "default": "\"\""
        },
        "iConsentType": {
          "id": 2,
          "type": "8",
          "default": "0"
        },
        "iBulletinId": {
          "id": 3,
          "type": "8",
          "default": "0"
        },
        "iConsentResult": {
          "id": 4,
          "type": "8",
          "default": "0"
        }
      }
    },
    "Cmd_Login_Agree_SC": {
      "file": "08258.luac.lua",
      "fields": {
        "iConsentTime": {
          "id": 0,
          "type": "8",
          "default": "0"
        }
      }
    },
    "CmdZoneInfo": {
      "file": "08258.luac.lua",
      "fields": {
        "iZoneId": {
          "id": 0,
          "type": "8",
          "default": "0"
        },
        "sZoneName": {
          "id": 1,
          "type": "13",
          "default": "\"\""
        },
        "iStatus": {
          "id": 2,
          "type": "8",
          "default": "0"
        },
        "iFlag": {
          "id": 3,
          "type": "8",
          "default": "0"
        },
        "sVersion": {
          "id": 4,
          "type": "13",
          "default": "\"\""
        },
        "sChannel": {
          "id": 5,
          "type": "13",
          "default": "\"\""
        },
        "iMergeToZone": {
          "id": 6,
          "type": "8",
          "default": "0"
        },
        "bIsMergeZone": {
          "id": 7,
          "type": "1",
          "default": "false"
        }
      }
    },
    "CmdRoleInfo": {
      "file": "08258.luac.lua",
      "fields": {
        "iZoneId": {
          "id": 0,
          "type": "8",
          "default": "0"
        },
        "iRoleId": {
          "id": 1,
          "type": "10",
          "default": "\"0\""
        },
        "sRoleName": {
          "id": 2,
          "type": "13",
          "default": "\"\""
        },
        "iLevel": {
          "id": 3,
          "type": "8",
          "default": "0"
        },
        "iUpdateTime": {
          "id": 4,
          "type": "8",
          "default": "0"
        }
      }
    },
    "CmdRegionInfo": {
      "file": "08258.luac.lua",
      "fields": {
        "iRegionId": {
          "id": 0,
          "type": "8",
          "default": "0"
        },
        "sRegionName": {
          "id": 1,
          "type": "13",
          "default": "\"\""
        },
        "sPingServer": {
          "id": 2,
          "type": "13",
          "default": "\"\""
        },
        "sCountryList": {
          "id": 3,
          "type": "13",
          "default": "\"\""
        }
      }
    },
    "CmdAccountInfo": {
      "file": "08258.luac.lua",
      "fields": {
        "sAccountName": {
          "id": 0,
          "type": "13",
          "default": "\"\""
        },
        "mData": {
          "id": 1,
          "type": "SdpMap",
          "default": "13"
        },
        "iUnlockTime": {
          "id": 2,
          "type": "8",
          "default": "0"
        },
        "iBanTime": {
          "id": 3,
          "type": "8",
          "default": "0"
        },
        "iCanUnbindTime": {
          "id": 4,
          "type": "8",
          "default": "0"
        },
        "bInterwork": {
          "id": 5,
          "type": "1",
          "default": "false"
        },
        "iInterworkOriOsType": {
          "id": 6,
          "type": "8",
          "default": "0"
        },
        "sUsaEmailToken": {
          "id": 7,
          "type": "13",
          "default": "\"\""
        }
      }
    }
  }
}

const typeKind = {
  '1': 'bool',
  '7': 'int32',
  '8': 'uint32',
  '9': 'int64',
  '10': 'uint64',
  '11': 'float',
  '12': 'double',
  '13': 'string'
}

const typeName = type => typeKind[String(type)] || String(type)

function listCommands(filter) {
  const q = filter ? String(filter).toLowerCase() : ''
  return Object.entries(data.cmdIds)
    .filter(([name]) => !q || name.toLowerCase().includes(q) || String(data.cmdIds[name]).includes(q))
    .map(([name, id]) => ({ id, name }))
}

function getProto(name) {
  const key = Object.keys(data.structs).find(k => k !== '_meta' && k.toLowerCase() === String(name).toLowerCase())
  if (!key) {
    const suggestions = Object.keys(data.structs).filter(k => k !== '_meta' && k.toLowerCase().includes(String(name).toLowerCase()))
    throw new Error('proto tidak ditemukan: ' + name + (suggestions.length ? '; mirip: ' + suggestions.join(', ') : ''))
  }
  const s = data.structs[key]
  return {
    name: key,
    source: s.file,
    fields: Object.entries(s.fields).map(([field, d]) => ({
      name: field,
      id: d.id,
      type: d.type,
      kind: typeName(d.type),
      default: d.default
    }))
  }
}

function buildRequest(cmdName, values) {
  const name = Object.keys(data.structs).find(k => k !== '_meta' && k.toLowerCase() === String(cmdName).toLowerCase())
  if (!name) throw new Error('proto tidak ditemukan: ' + cmdName)
  const s = data.structs[name]
  const fields = {}
  for (const [field, d] of Object.entries(s.fields)) {
    const raw = d.default
    let def = raw
    if (raw === 'nil' || raw === undefined) def = null
    else if (raw === 'true') def = true
    else if (raw === 'false') def = false
    else if (String(d.type) === '9' || String(d.type) === '10') def = String(raw).replace(/^"|"$/g, '')
    else if (/^-?\d+(\.\d+)?$/.test(String(raw))) def = Number(raw)
    else if (typeof raw === 'string' && raw.startsWith('"') && raw.endsWith('"')) def = raw.slice(1, -1)
    fields[field] = def
  }
  if (values) Object.assign(fields, values)
  const cmdIdName = 'CmdId_' + name.replace(/^Cmd_/, '')
  return { name, cmdId: data.cmdIds[cmdIdName] ?? null, fields }
}

function buildStalkRequest(uid, zone, rewardPredictId) {
  if (uid === undefined || !/^\d+$/.test(String(uid))) throw new Error('uid wajib angka')
  if (zone === undefined || !/^\d+$/.test(String(zone))) throw new Error('zone wajib angka')
  const req = buildRequest('Cmd_Role_GetPlayerBaseInfo_CS', {
    ulUid: String(uid),
    uiSvrId: Number(zone),
    sRewardPredictId: rewardPredictId ?? ''
  })
  req.cmdId = data.cmdIds.CmdId_Role_GetPlayerBaseInfo_CS
  req.responseCmdId = data.cmdIds.CmdId_Role_GetPlayerBaseInfo_SC
  req.responseProto = 'Cmd_Role_GetPlayerBaseInfo_SC'
  req.socket = 'Socket_GameServer'
  req.note = 'alternatif: Cmd_Role_FriendBaseInfo_CS (10157), Cmd_Role_GetCardInfo_CS (11498), Cmd_Role_GetPlayerBattleInfo_New_CS (10159), Cmd_Role_GetPlayerHeroInfo_New_CS (10161), Cmd_Role_GetPlayerLeagueInfo_CS (10165), Cmd_Role_GetPersonalCardList_CS (10431) dengan ulUid + uiSvrId yang sama'
  return req
}

function createClient(transport) {
  if (!transport || typeof transport.send !== 'function') throw new Error('transport.send wajib ada')
  const call = (cmd, values) => {
    const req = buildRequest(cmd, values)
    req.cmdId = data.cmdIds['CmdId_' + cmd.replace(/^Cmd_/, '')] ?? null
    if (req.cmdId === null) throw new Error('cmdId tidak ditemukan untuk ' + cmd)
    return transport.send(req)
  }
  return {
    stalk: (uid, zone) => call('Cmd_Role_GetPlayerBaseInfo_CS', { ulUid: String(uid), uiSvrId: Number(zone) }),
    friendBaseInfo: (uid, zone) => call('Cmd_Role_FriendBaseInfo_CS', { vRoleKey: [{ iZoneId: Number(zone), iRoleUId: String(uid) }] }),
    cardInfo: (uid, zone) => call('Cmd_Role_GetCardInfo_CS', { iRoleId: String(uid), iZoneId: Number(zone) }),
    battleInfo: (uid, zone) => call('Cmd_Role_GetPlayerBattleInfo_New_CS', { ulUid: String(uid), uiSvrId: Number(zone) }),
    heroInfo: (uid, zone) => call('Cmd_Role_GetPlayerHeroInfo_New_CS', { ulUid: String(uid), uiSvrId: Number(zone) }),
    leagueInfo: (uid, zone) => call('Cmd_Role_GetPlayerLeagueInfo_CS', { ulUid: String(uid), uiSvrId: Number(zone) }),
    cardList: () => call('Cmd_Role_GetPersonalCardList_CS', {}),
    findFriend: target => call('Cmd_Friend_FindFriends_CS', /^\d+$/.test(String(target)) ? { ulUid: String(target) } : { sName: String(target) }),
    visitList: param => call('Cmd_Role_GetVisitorList_CS', { iClientParam: Number(param ?? 0) }),
    likerList: () => call('Cmd_Role_GetLikerList_CS', {}),
    raw: call
  }
}

function probe(host, port) {
  return new Promise(resolve => {
    const start = Date.now()
    const socket = net.createConnection({ host, port: Number(port) })
    let done = false
    const finish = result => {
      if (done) return
      done = true
      socket.destroy()
      resolve({ host, port: Number(port), ...result, ms: Date.now() - start })
    }
    socket.setTimeout(8000)
    socket.once('connect', () => finish({ reachable: true }))
    socket.once('timeout', () => finish({ reachable: false, error: 'timeout' }))
    socket.once('error', err => finish({ reachable: false, error: err.code || err.message }))
  })
}

function parseJsonInput(input) {
  const text = String(input)
  if (text.trim().startsWith('{') || text.trim().startsWith('[')) return JSON.parse(text)
  if (!fs.existsSync(text)) throw new Error('file/json tidak ditemukan: ' + text)
  return JSON.parse(fs.readFileSync(text, 'utf8'))
}

function parseValue(raw, field) {
  if (raw === undefined) return raw
  if (field) {
    const type = String(field.type)
    if (type === '1') return raw === true || raw === 'true' || raw === '1'
    if (type === '9' || type === '10') return /^-?\d+$/.test(String(raw)) ? String(raw) : raw
    if (['7', '8', '11', '12'].includes(type)) {
      const n = Number(raw)
      if (Number.isNaN(n)) throw new Error('nilai bukan angka: ' + raw)
      return n
    }
    if (type === '13') return String(raw)
    if (String(raw).startsWith('[') || String(raw).startsWith('{')) return JSON.parse(raw)
  }
  if (raw === 'true') return true
  if (raw === 'false') return false
  if (/^-?\d+$/.test(String(raw))) return Number(raw)
  return raw
}

function normalizeCmdName(cmdName) {
  const name = String(cmdName)
  if (name.startsWith('Cmd_')) return name
  if (data.structs['Cmd_' + name]) return 'Cmd_' + name
  return name
}

function getRequest(cmdName, assignments) {
  const name = normalizeCmdName(cmdName)
  const proto = getProto(name)
  const values = {}
  for (const [key, value] of Object.entries(assignments || {})) {
    const field = proto.fields.find(f => f.name === key)
    if (!field) throw new Error('field tidak dikenal: ' + key)
    values[key] = parseValue(value, field)
  }
  const req = buildRequest(name, values)
  const responseName = name.replace(/_CS$/, '_SC')
  req.responseProto = responseName
  req.responseCmdId = data.cmdIds['CmdId_' + responseName.replace(/^Cmd_/, '')] ?? null
  req.socket = 'Socket_GameServer'
  return req
}

function buildSearchRequest(target) {
  if (target === undefined || String(target).trim() === '') throw new Error('target wajib diisi')
  const value = String(target).trim()
  const numeric = /^\d+$/.test(value)
  const req = getRequest('Cmd_Friend_FindFriends_CS', numeric ? { ulUid: value } : { sName: value })
  req.note = numeric
    ? 'cari pemain berdasarkan UID (ulUid)'
    : 'cari pemain berdasarkan nama (sName)'
  return req
}

function parseResponse(cmdName, input, full) {
  const name = normalizeCmdName(cmdName).replace(/_CS$/, '_SC')
  const proto = getProto(name)
  const raw = typeof input === 'object' && input !== null ? input : parseJsonInput(input)
  if (Array.isArray(raw) || typeof raw !== 'object') throw new Error('payload harus object hasil unpack SDP')
  const defaults = buildRequest(name, {}).fields
  const fields = {}
  let filled = 0
  for (const field of proto.fields) {
    if (Object.prototype.hasOwnProperty.call(raw, field.name)) {
      fields[field.name] = raw[field.name]
      filled++
    } else {
      fields[field.name] = defaults[field.name]
    }
  }
  const unknown = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!Object.prototype.hasOwnProperty.call(fields, key)) unknown[key] = value
  }
  const result = { name, source: proto.source, fieldCount: proto.fields.length, filled, fields, unknown }
  if (full) result.raw = raw
  return result
}

function formatProfile(input, full) {
  const raw = typeof input === 'object' && input !== null ? input : parseJsonInput(input)
  if (Array.isArray(raw) || typeof raw !== 'object') throw new Error('payload harus object hasil unpack SDP')
  const pick = (o, key, fallback) => o && o[key] !== undefined && o[key] !== null ? o[key] : fallback
  const collection = pick(raw, 'stPlayerCollection', {}) || {}
  const profile = {
    uid: String(pick(raw, 'ulUid', '')),
    zone: pick(raw, 'uiSvrId', 0),
    name: pick(raw, 'sName', ''),
    level: pick(raw, 'uiLevel', 0),
    gender: pick(raw, 'uiGender', 0),
    nationality: pick(raw, 'uiNationality', 0),
    faceId: pick(raw, 'uiFaceId', 0),
    faceBorderId: pick(raw, 'iFaceBorderId', 0),
    sign: pick(raw, 'sSign', ''),
    rank: {
      pvpRank: pick(raw, 'uiPVPRank', 0),
      rankLevel: pick(raw, 'uiRankLevel', 0),
      historyRankLevel: pick(raw, 'uiHistoryRankLevel', 0),
      mythPoint: pick(raw, 'iMythPoint', 0),
      historyMythPoint: pick(raw, 'iHistoryMythPoint', 0),
      honorMythicNum: pick(raw, 'iHonorMythicNum', 0),
      magicChessRankId: pick(raw, 'uiMagicChessRankID', 0),
      survivalRankId: pick(raw, 'iSurvivalRankId', 0)
    },
    team: {
      id: pick(raw, 'iTeamId', 0),
      name: pick(raw, 'sTeamName', ''),
      simpleName: pick(raw, 'sTeamSimpleName', '')
    },
    social: {
      fans: pick(raw, 'iFansNum', 0),
      support: pick(raw, 'iBeSupportNum', 0),
      reputation: pick(raw, 'iReputation', 0),
      totalLoginDays: pick(raw, 'iTotalLoginDays', 0),
      visitors: pick(raw, 'vVisitors', []),
      medal: pick(raw, 'vMedal', [])
    },
    battle: {
      totalBattleNum: pick(raw, 'iBattleTotalNum', 0),
      heroNum: pick(raw, 'uiHeroNum', 0),
      heroSkinNum: pick(raw, 'uiHeroSkinNum', 0),
      usedHero: pick(raw, 'vecUsedHero', []),
      recentHero: pick(raw, 'vRecentHero', []),
      mostUseHeroIds: pick(raw, 'vMostUseHeroIds', []),
      skinList: pick(raw, 'vSkinList', [])
    },
    collection: {
      level: pick(collection, 'uiCollectionLv', 0),
      totalScore: pick(collection, 'uiTotalScore', 0),
      heroComplete: pick(collection, 'uiHeroCompleteCnt', 0),
      suitComplete: pick(collection, 'uiSuitCompleteCnt', 0),
      rank: pick(collection, 'uRank', 0),
      show: pick(collection, 'uiShow', 0),
      likeCount: pick(collection, 'iBelikeCount', 0),
      raw: collection
    },
    live: {
      openLive: pick(raw, 'bOpenLive', false),
      certifiedLive: pick(raw, 'bCertifiedLive', false),
      popularity: pick(raw, 'uiLivePopular', 0)
    }
  }
  const parsed = parseResponse('Cmd_Role_GetPlayerBaseInfo_SC', raw)
  const result = {
    profile,
    fieldCount: parsed.fieldCount,
    filled: parsed.filled,
    fields: parsed.fields,
    unknown: parsed.unknown
  }
  if (full) result.raw = raw
  return result
}

function getCommand(cmdName, ...pairs) {
  const assignments = {}
  for (const pair of pairs) {
    const index = String(pair).indexOf('=')
    if (index <= 0) throw new Error('format field=value: ' + pair)
    assignments[String(pair).slice(0, index)] = String(pair).slice(index + 1)
  }
  return getRequest(cmdName, assignments)
}

const commands = {
  cmds: listCommands,
  proto: getProto,
  stalk: buildStalkRequest,
  search: buildSearchRequest,
  get: getCommand,
  parse: parseResponse,
  profile: formatProfile,
  endpoints: () => data.endpoints,
  probe
}

async function main([command, ...args]) {
  if (!Object.hasOwn(commands, command)) throw new Error('pakai: ' + Object.keys(commands).join(', '))
  const result = await commands[command](...args)
  console.log(JSON.stringify({ status: true, result }, null, 2))
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => {
    console.log(JSON.stringify({ status: false, message: error.message }, null, 2))
    process.exitCode = 1
  })
}

module.exports = { commands, listCommands, getProto, getRequest, getCommand, buildRequest, buildStalkRequest, buildSearchRequest, parseResponse, formatProfile, createClient, probe, data }
