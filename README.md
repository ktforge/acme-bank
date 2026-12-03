# Acme Bank

This is the "Securing Acme Bank" off-platform project from Codecademy's Full-Stack Engineer path. Acme Bank is a small Node and Express banking app that came full of security holes on purpose, and my job was to find and close them.

There's no live site for this one. It runs locally from the terminal.

## What I fixed

- Added helmet so every response gets security headers like Content-Security-Policy and X-Frame-Options.
- Locked down the session cookie with httpOnly, sameSite strict, and a 30 minute timeout, so scripts and other sites can't grab it.
- Validated forum comments with express-validator. Comments get trimmed, capped at 500 characters, and escaped, so a `<script>` tag shows up as plain text instead of running.
- Switched the login, forum, ledger search, and transfer queries from string interpolation to `?` placeholders, which shuts down SQL injection like typing `admin' --` as a username.
- Parsed the ledger search to a whole number before it touches the database.
- Blocked path traversal on the records download, so changing the file name to `../app.js` no longer shows the server's source code.
- Stopped negative transfers. Before, sending -500 to another account actually took 500 from them.
- Set up ESLint and cleaned up everything it flagged.

## What I learned

The app wouldn't even start at first. The starter uses an old sqlite3 version that has no prebuilt file for Node 24, and npm had blocked its install script. Upgrading sqlite3 and approving the script fixed it.

The project's reference code sets the cookie to `secure: true`, but that only sends the cookie over https. On plain `http://localhost` my login just bounced me back to the login page with no error, so I left it `false` with a note to flip it once the site runs on https.

The reference code also calls `validator.escape()` from express-validator, but version 6 doesn't export that function, so posting a comment would crash. I used the `body("comment")` middleware instead, which is how the library is meant to be used.

For the download fix, the suggested check just looked for the text `history_files\` somewhere in the path. A path like `..\..\other\history_files\x` would still pass. I normalized the path and checked that it starts with the full history_files folder instead.

ESLint turned out to be more than formatting. It caught variables like `username` and `file_name` that were never declared, which made them globals shared by every request. Two people logged in at once could have seen each other's info. The starter's ESLint config was also broken (the `strict` rule was missing its severity), so I fixed that first.

## How to run it

```
npm install
node app
```

Then open http://localhost:3000 and log in with one of the sample accounts in `bank_sample.db`:

```
username: admin
password: C0deC@demy_Rocks!
```

The terminal should show:

```
Server is running on port: 3000
```

To check the code with ESLint:

```
npx eslint app.js
```

Built by DeVante Bush
