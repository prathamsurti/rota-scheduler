const schedules = new Map();
const staff = new Map();

function saveSchedule(date, schedule) {
  schedules.set(date, schedule);
}

function getSchedule(date) {
  return schedules.get(date);
}

function saveStaff(staffList) {
  staffList.forEach(s => staff.set(s.id, s));
}

function getStaff(id) {
  return staff.get(id);
}

function getAllStaff() {
  return Array.from(staff.values());
}

module.exports = {
  saveSchedule,
  getSchedule,
  saveStaff,
  getStaff,
  getAllStaff
};