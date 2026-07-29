# Auth-Gated App Testing Playbook (Vedo Records)

## Step 1: Create Test User & Session
```
mongosh --eval "
use('test_database');
var userId = 'test-user-' + Date.now();
var sessionToken = 'test_session_' + Date.now();
db.users.insertOne({
  user_id: userId,
  email: 'test.user.' + Date.now() + '@example.com',
  name: 'Test User',
  picture: 'https://via.placeholder.com/150',
  role: 'artist',
  created_at: new Date()
});
db.user_sessions.insertOne({
  user_id: userId,
  session_token: sessionToken,
  expires_at: new Date(Date.now() + 7*24*60*60*1000),
  created_at: new Date()
});
print('Session token: ' + sessionToken);
print('User ID: ' + userId);
"
```

## Roles
- `owner` — full access (virtualpratham@gmail.com is auto-owner)
- `staff` — studio engineer, semi-access
- `artist` — client, own projects only

## Notes for testers
- session cookie name: `session_token`
- Auth callback flow uses `#session_id=...` fragment
- Verify /api/auth/me returns {user_id, email, name, role, picture}
