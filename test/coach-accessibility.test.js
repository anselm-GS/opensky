const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const Module = require("node:module");

const load = Module._load;
const windows = [];
const ipcMain = new EventEmitter();

class FakeWindow extends EventEmitter {
  constructor(options) {
    super();
    this.options = options;
    this.destroyed = false;
    this.webContents = Object.assign(new EventEmitter(), {
      setWindowOpenHandler() {},
    });
    windows.push(this);
  }
  loadFile() {}
  setAlwaysOnTop() {}
  showInactive() {
    this.inactive = (this.inactive || 0) + 1;
  }
  show() {
    this.shown = (this.shown || 0) + 1;
  }
  hide() {
    this.hidden = (this.hidden || 0) + 1;
  }
  isDestroyed() {
    return this.destroyed;
  }
}

Module._load = function (name, ...rest) {
  if (name === "electron")
    return {
      BrowserWindow: FakeWindow,
      ipcMain,
      screen: {
        getPrimaryDisplay: () => ({
          workArea: { x: 0, y: 0, width: 1280, height: 800 },
        }),
      },
    };
  if (name === "./speech") return { Speech: class Speech {} };
  if (name === "./visibility") return { everywhere() {} };
  return load.call(this, name, ...rest);
};
const { Setup } = require("../app/setup-window");
Module._load = load;

test(
  "the practice coach is in the task switcher without stealing focus from the bar",
  () => {
    windows.length = 0;
    const setup = new Setup({ showBar() {} });
    setup.window = {
      isDestroyed: () => false,
      hide() {},
    };

    setup.startCoach();
    const coach = windows[0];

    // macOS keeps the coach out of the Dock; Windows and Linux must expose it
    // as a normal window so keyboard and screen-reader users can reach it.
    assert.equal(coach.options.skipTaskbar, process.platform === "darwin");
    coach.emit("ready-to-show");
    assert.equal(coach.inactive, 1);
    assert.equal(coach.shown || 0, 0);
  },
);
