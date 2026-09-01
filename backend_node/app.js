const express = require('express');
const cors = require('cors');
require('dotenv').config();


require('./config/db'); 

const app = express();

app.use(cors());
app.use(express.json({ limit: '15mb' }));

const{createAuditLogTable} = require("../backend_node/models/AuditLog");
const{createInspectionTable} = require("../backend_node/models/Inspection");
const{createWorkerTable} = require("../backend_node/models/Worker");
const{createAttendanceTable} = require("../backend_node/models/Attendance");
const workerRoutes = require("../backend_node/routes/worker.routes");
const attendanceRoutes = require("../backend_node/routes/attendence.routes");
const inspectionRoutes = require("../backend_node/routes/inspection.routes");
const authRoutes = require("../backend_node/routes/auth.routes");
const dashboardRoutes = require("../backend_node/routes/dashboard.routes");
const ticketRoutes = require("./routes/tickets.routes");


app.get('/health', (req, res) => {
  res.json({ status: 'Server is running' });
});


createAuditLogTable();
createInspectionTable();
createWorkerTable();
createAttendanceTable();

app.use("/api/worker",workerRoutes);
app.use("/api/attendance",attendanceRoutes);
app.use("/api/inspections",inspectionRoutes);
app.use("/api/auth",authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/tickets", ticketRoutes);

const PORT = process.env.PORT;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});