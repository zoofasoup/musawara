# Demo workspace

For demo videos and trying things out. Runs only on this computer.

```bash
cd ~/Projects/musawara-platform/admin
npm run demo              # start
npm run demo -- --reset   # fresh data (do this before recording)
```

- Open http://localhost:8790. The login is printed when it starts.
- All people, numbers and chats are invented (`data.mjs`). Edit that file, then `--reset`.
- WhatsApp is pretend (`wa-stub.mjs`): messages appear and get ticks, nothing leaves the computer. Customers do not reply.
- Uses the real gateway code from `~/Projects/wa-crm` (or `WA_CRM_DIR`) with its own data folder.
