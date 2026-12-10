# Telegram topics: production values

Read from the real SimbaCasa group on 10 Dec 2026 (17,094 members). See
`src/lib/telegram-topics.ts` for how posts pick a topic.

Set these in Vercel (Production):

```
TELEGRAM_GROUP_ID=-1001231597778
TELEGRAM_TOPICS={"berlin-short":105919,"berlin-mid":105920,"berlin-long":105921,"germany":31453,"mexico":30193,"brazil":41116,"portugal":30150,"us-east":106231,"us-west":31033,"france":30844,"spain":105997,"balearics":31032,"canaries":33435,"south-africa":35233,"uk":31454,"italy":31451,"netherlands":30151,"switzerland":31287,"greece":30677,"austria":31456,"nordics":30760,"bali":31031,"others":105922,"home-swapping":86699}
```

Topics in the group that posts never go to: Chat (1), Guidelines (30461),
Announcements (74882), Share & Gift (74317), Berlin Art & Curiosities (85850),
Vouchboard (115888), Work Exchange (133390).

To read a topic's number: open it in Telegram, "Copy link"; the link ends in
`/<group>/<topic number>`. When a topic is added or renamed in the group, add
it to `TOPICS` in `src/lib/telegram-topics.ts` and to `TELEGRAM_TOPICS`.
