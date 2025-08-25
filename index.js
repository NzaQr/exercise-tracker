const express = require("express");
const app = express();
const cors = require("cors");
const bodyParser = require("body-parser");

require("dotenv").config();

app.use(cors());
app.use(express.static("public"));
app.get("/", (req, res) => {
  res.sendFile(__dirname + "/views/index.html");
});
const mongoose = require("mongoose");
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const exerciseSchema = new mongoose.Schema({
  username: { type: String, required: true },
  description: { type: String, required: true },
  duration: { type: Number, required: true },
  date: { type: Date, required: true },
});

const Exercise = mongoose.model("Exercise", exerciseSchema);

const userSchema = new mongoose.Schema({
  username: { type: String, required: true },
});

const User = mongoose.model("User", userSchema);

const logSchema = new mongoose.Schema({
  username: { type: String, required: true },
  count: { type: Number, required: true },
  log: [
    {
      description: { type: String, required: true },
      duration: { type: Number, required: true },
      date: { type: Date, required: true },
    },
  ],
});

const Log = mongoose.model("Log", logSchema);

app.post("/api/users", (req, res) => {
  bodyParser.urlencoded({ extended: false })(req, res, () => {
    console.log(req.body);
    const { username } = req.body;
    const user = new User({ username });
    user.save();
    res.json({ username, _id: user._id });
  });
});

app.get("/api/users", (req, res) => {
  User.find({}).then((users) => {
    res.json(users);
  });
});

app.post("/api/users/:_id/exercises", async (req, res) => {
  bodyParser.urlencoded({ extended: false })(req, res, async () => {
    const { _id } = req.params;
    const { description, duration, date } = req.body;
    const user = await User.findById(_id);
    const exercise = new Exercise({
      description,
      duration,
      date: date ? new Date(date).toDateString() : new Date().toDateString(),
    });
    let userLog = await Log.findOne({ username: user.username });
    if (!userLog) {
      userLog = new Log({
        username: user.username,
        count: 1,
        log: [
          {
            description: exercise.description,
            duration: exercise.duration,
            date: exercise.date,
          },
        ],
      });
    } else {
      userLog.log.push({
        description: exercise.description,
        duration: exercise.duration,
        date: exercise.date,
      });
      userLog.count = userLog.log.length;
    }
    await userLog.save();
    await user.save();
    res.json({
      _id: user._id,
      username: user.username,
      description: exercise.description,
      duration: exercise.duration,
      date: exercise.date,
    });
  });
});

app.get("/api/users/:_id/logs", async (req, res) => {
  const { _id } = req.params;
  const { from, to, limit } = req.query;
  const user = await User.findById(_id);
  const log = await Log.findOne({ username: user.username });

  let logFiltered = log.log;

  if (from) {
    const fromDate = new Date(from);
    logFiltered = logFiltered.filter(
      (exercise) => new Date(exercise.date) >= fromDate
    );
  }
  if (to) {
    const toDate = new Date(to);
    logFiltered = logFiltered.filter(
      (exercise) => new Date(exercise.date) <= toDate
    );
  }

  let limitedLog = logFiltered;
  if (limit && !isNaN(Number(limit))) {
    limitedLog = logFiltered.slice(0, Number(limit));
  }

  res.json({
    username: user.username,
    count: logFiltered.length,
    _id: user._id,
    log: limitedLog.map((exercise) => ({
      description: exercise.description,
      duration: exercise.duration,
      date: new Date(exercise.date).toDateString(),
    })),
  });
});

const listener = app.listen(process.env.PORT || 3000, () => {
  console.log("Your app is listening on port " + listener.address().port);
});
