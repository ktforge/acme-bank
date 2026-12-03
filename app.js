"use strict";
const sqlite3 = require("sqlite3");
const express = require("express");
const session = require("express-session");
const path = require("path");
const fs = require("fs");
// sets a bunch of safe http headers for us
const helmet = require("helmet");
// body() checks fields on req.body, validationResult tells us if any check failed
const { body, validationResult } = require("express-validator");
const db = new sqlite3.Database("./bank_sample.db");

const app = express();
const PORT = 3000;
// turn on helmet before any routes run
app.use(helmet());
app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));

// session cookie locked down so scripts and other sites can't grab it
app.use(
  session({
    secret: "secret",
    resave: true,
    saveUninitialized: true,
    cookie: {
      httpOnly: true,
      sameSite: "strict",
      // logs you out after 30 minutes
      maxAge: 30 * 60 * 1000,
      // only true once the site runs on https
      secure: false,
    },
  }),
);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.get("/", function (request, response) {
  response.sendFile(path.join(__dirname + "/html/login.html"));
});

//LOGIN SQL
app.post("/auth", function (request, response) {
  const username = request.body.username;
  const password = request.body.password;
  if (username && password) {
    // ? placeholders keep what the user typed as plain data, never part of the sql
    db.get(
      "SELECT * FROM users WHERE username = ? AND password = ?",
      [username, password],
      function (error, results) {
        console.log(error);
        console.log(results);
        if (results) {
          request.session.loggedin = true;
          request.session.username = results["username"];
          request.session.balance = results["balance"];
          request.session.file_history = results["file_history"];
          request.session.account_no = results["account_no"];
          response.redirect("/home");
        } else {
          response.send("Incorrect Username and/or Password!");
        }
        response.end();
      },
    );
  } else {
    response.send("Please enter Username and Password!");
    response.end();
  }
});

//Home Menu No Exploits Here.
app.get("/home", function (request, response) {
  if (request.session.loggedin) {
    // const keeps these inside this request instead of making shared globals
    const username = request.session.username;
    const balance = request.session.balance;
    response.render("home_page", { username, balance });
  } else {
    response.redirect("/");
  }
  response.end();
});

//CSRF CODE SECURED. SEE HEADERS SET ABOVE
app.get("/transfer", function (request, response) {
  if (request.session.loggedin) {
    const sent = "";
    response.render("transfer", { sent });
  } else {
    response.redirect("/");
  }
});

//CSRF CODE
app.post("/transfer", function (request, response) {
  if (request.session.loggedin) {
    console.log("Transfer in progress");
    const balance = request.session.balance;
    const account_to = parseInt(request.body.account_to, 10);
    const amount = parseInt(request.body.amount, 10);
    const account_from = request.session.account_no;
    // amount has to be positive or someone could "send" -500 and take money
    if (account_to && amount > 0) {
      if (balance > amount) {
        db.get(
          "UPDATE users SET balance = balance + ? WHERE account_no = ?",
          [amount, account_to],
          function (error, results) {
            console.log(error);
            console.log(results);
          },
        );
        db.get(
          "UPDATE users SET balance = balance - ? WHERE account_no = ?",
          [amount, account_from],
          function () {
            const sent = "Money Transfered";
            response.render("transfer", { sent });
          },
        );
      } else {
        const sent = "You Don't Have Enough Funds.";
        response.render("transfer", { sent });
      }
    } else {
      const sent = "";
      response.render("transfer", { sent });
    }
  } else {
    response.redirect("/");
  }
});

//PATH TRAVERSAL CODE
app.get("/download", function (request, response) {
  if (request.session.loggedin) {
    const file_name = request.session.file_history;
    response.render("download", { file_name });
  } else {
    response.redirect("/");
  }
  response.end();
});

// only lets you download files that live inside history_files
app.post("/download", function (request, response) {
  if (request.session.loggedin) {
    const file_name = request.body.file;

    // the one folder downloads are allowed to come from
    const rootDir = path.join(process.cwd(), "history_files") + path.sep;
    // full path to the file they asked for
    const root_directory = path.join(
      process.cwd(),
      "/history_files/",
      file_name,
    );
    // squash any ../ so we can see where the path really ends up
    const fileName = path.normalize(root_directory);

    response.statusCode = 200;
    response.setHeader("Content-Type", "text/html");

    try {
      // anything that lands outside history_files gets turned away
      if (!fileName.startsWith(rootDir)) {
        response.end("File not found");
      } else {
        const content = fs.readFileSync(fileName, "utf8");
        response.end(content);
      }
    } catch (err) {
      console.log(err);
      response.end("File not found");
    }
  } else {
    response.redirect("/");
  }
  response.end();
});
//XSS CODE
app.get("/public_forum", function (request, response) {
  if (request.session.loggedin) {
    db.all(`SELECT username,message FROM public_forum`, (err, rows) => {
      console.log(rows);
      console.log(err);
      response.render("forum", { rows });
    });
  } else {
    response.redirect("/");
  }
  //response.end();
});

// trims spaces, caps length, and turns < > & ' " into harmless text
app.post(
  "/public_forum",
  body("comment").trim().isLength({ max: 500 }).escape(),
  function (request, response) {
    if (request.session.loggedin) {
      // empty comment if it broke a rule, so nothing gets saved
      const comment = validationResult(request).isEmpty()
        ? request.body.comment
        : "";
      const username = request.session.username;
      if (comment) {
        // same ? trick so a comment can't rewrite the insert
        db.all(
          "INSERT INTO public_forum (username,message) VALUES (?, ?)",
          [username, comment],
          (err) => {
            console.log(err);
          },
        );
        db.all(`SELECT username,message FROM public_forum`, (err, rows) => {
          console.log(rows);
          console.log(err);
          response.render("forum", { rows });
        });
      } else {
        db.all(`SELECT username,message FROM public_forum`, (err, rows) => {
          console.log(rows);
          console.log(err);
          response.render("forum", { rows });
        });
      }
    } else {
      response.redirect("/");
    }

    //response.end();
  },
);

//SQL UNION INJECTION
app.get("/public_ledger", function (request, response) {
  if (request.session.loggedin) {
    // account numbers are whole numbers, anything else becomes NaN
    const id = parseInt(request.query.id, 10);
    if (id) {
      // ? keeps the search value out of the sql itself
      db.all(
        "SELECT * FROM public_ledger WHERE from_account = ?",
        [id],
        (err, rows) => {
          console.log("PROCESSING INPU");
          console.log(err);
          if (rows) {
            response.render("ledger", { rows });
          } else {
            response.render("ledger", { rows });
          }
        },
      );
    } else {
      db.all(`SELECT * FROM public_ledger`, (err, rows) => {
        if (rows) {
          response.render("ledger", { rows });
        } else {
          response.render("ledger", { rows });
        }
      });
    }
  } else {
    response.redirect("/");
  }
  //response.end();
});

app.listen(PORT, () => {
  console.log(`Server is running on port: ${PORT}`);
});
