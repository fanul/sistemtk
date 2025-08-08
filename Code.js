// Copyright 2025
// This script provides backend services for the Kindergarten Financial Web App.
// Version 13.0 FINAL - Enhanced Logging & Wording

// --- CONFIGURATION ---
const SPREADSHEET_ID = "1xybf-d9FlgpkOP8_FBvOyA9hwDnP_9yOX2JMthnuva0";
const CONFIG = {
  SHEET_NAMES: { USERS: 'Users', TRANSACTIONS: 'Transactions', CLASSES: 'Classes', MEMBERS: 'Members', LOGS: 'Logs', FEETYPES: 'FeeTypes', TRANSACTIONTYPES: 'TransactionTypes'},
  ROLES: { ADMIN: 'Administrator', OVERSEER: 'Overseer', CLERK: 'Clerk', },
  PAGE_SIZE: 15 
};

const ACTION_PERMISSIONS = {
    'getDashboardData': ['Administrator', 'Overseer', 'Clerk'],
    'getUsers': ['Administrator', 'Overseer'],
    'saveUser': ['Administrator', 'Overseer'],
    'deleteUser': ['Administrator'],
    'getClasses': ['Administrator', 'Overseer', 'Clerk'],
    'saveClass': ['Administrator', 'Overseer'],
    'deleteClass': ['Administrator', 'Overseer'],
    'getTransactions': ['Administrator', 'Overseer', 'Clerk'],
    'getTransactionById': ['Administrator', 'Overseer', 'Clerk'],
    'saveTransaction': ['Administrator', 'Clerk'],
    'deleteTransaction': ['Administrator', 'Clerk'],
    'getMembers': ['Administrator', 'Overseer', 'Clerk'],
    'saveMember': ['Administrator', 'Overseer', 'Clerk'],
    'deleteMember': ['Administrator', 'Overseer', 'Clerk'],
    'getPaymentStatus': ['Administrator', 'Overseer', 'Clerk'],
    'recordPayment': ['Administrator', 'Overseer', 'Clerk'],
    'getFeeTypes': ['Administrator', 'Overseer'],
    'saveFeeType': ['Administrator', 'Overseer'],
    'deleteFeeType': ['Administrator', 'Overseer'],
    'getTransactionTypes': ['Administrator', 'Overseer'],
    'saveTransactionType': ['Administrator', 'Overseer'],
    'deleteTransactionType': ['Administrator', 'Overseer']
};

// =================================================================
// CORE APP FUNCTIONS
// =================================================================

function getSpreadsheet() { if (!SPREADSHEET_ID || SPREADSHEET_ID === "YOUR_SPREADSHEET_ID_HERE") { throw new Error("FATAL: Spreadsheet ID has not been set in Code.gs file."); } return SpreadsheetApp.openById(SPREADSHEET_ID); }
function doGet(e) { const html = HtmlService.createTemplateFromFile('Index').evaluate(); html.setTitle('TKIT Ar-Royyan Finance').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL); return html; }
function include(filename) { return HtmlService.createHtmlOutputFromFile(filename).getContent(); }

function processRequest(request) {
  try {
    const { action, payload, credentials } = request;
    console.log(`[processRequest] Action received: ${action}`);
    const user = _authenticateUser(credentials);
    if (action === 'getUserInfo') { return { status: 'success', data: user }; }
    if (!user.isAuthenticated) throw new Error(user.message || "Authentication failed. Please log in again.");
    const isOwner = Session.getEffectiveUser().getEmail().toLowerCase() === (user.email || '').toString().trim().toLowerCase();
    if (!isOwner) {
      const requiredRoles = ACTION_PERMISSIONS[action];
      if (requiredRoles && !requiredRoles.includes(user.role)) { throw new Error(`Access Denied: Your role ('${user.role}') cannot perform the action '${action}'.`); }
    }
    logAction(user.email, action, payload);
    switch (action) {
      case 'getDashboardData': return { status: 'success', data: getDashboardData(user, payload) };
      case 'getUsers': return { status: 'success', data: getUsers(payload) };
      case 'saveUser': return { status: 'success', data: saveUser(payload) };
      case 'deleteUser': return { status: 'success', data: deleteUser(payload.email) };
      case 'getClasses': return { status: 'success', data: getClasses() };
      case 'saveClass': return { status: 'success', data: saveClass(payload) };
      case 'deleteClass': return { status: 'success', data: deleteClass(payload.className) };
      case 'getTransactions': return { status: 'success', data: getTransactions(user, payload) };
      case 'saveTransaction': return { status: 'success', data: saveTransaction(payload, user) };
      case 'deleteTransaction': return { status: 'success', data: deleteTransaction(payload.id, user) };
      case 'getMembers': return { status: 'success', data: getMembers(user, payload) };
      case 'saveMember': return { status: 'success', data: saveMember(payload) };
      case 'deleteMember': return { status: 'success', data: deleteMember(payload.memberId) };
      case 'getPaymentStatus': return { status: 'success', data: getPaymentStatus(user, payload) };
      case 'recordPayment': return { status: 'success', data: recordPayment(user, payload) };
      case 'getFeeTypes': return { status: 'success', data: getFeeTypes() };
      case 'saveFeeType': return { status: 'success', data: saveFeeType(payload) };
      case 'deleteFeeType': return { status: 'success', data: deleteFeeType(payload.feeId) };
      case 'getTransactionTypes': return { status: 'success', data: getTransactionTypes() };
      case 'saveTransactionType': return { status: 'success', data: saveTransactionType(payload) };
      case 'deleteTransactionType': return { status: 'success', data: deleteTransactionType(payload.name) };
      default: throw new Error(`Unknown action: ${action}`);
    }
  } catch (error) {
    console.error(`CRITICAL ERROR in processRequest: ${error.toString()} at ${error.stack}`);
    logAction(Session.getActiveUser()?.getEmail() || request.credentials?.email || 'Unknown', 'ERROR', { errorMessage: error.message, stack: error.stack });
    return { status: 'error', message: `Server error: ${error.message}` };
  }
}

// =================================================================
// AUTHENTICATION & HELPER FUNCTIONS
// =================================================================

function getNavigation(user) { const isOwner = Session.getEffectiveUser().getEmail().toLowerCase() === (user.email || '').toString().trim().toLowerCase(); const role = user.role; const allNavItems = { 'Dashboard': { page: 'dashboard-page', roles: ['Administrator', 'Overseer', 'Clerk'] }, 'Transaksi': { page: 'transactions-page', roles: ['Administrator', 'Overseer', 'Clerk'] },'Jenis Transaksi': { page: 'transactiontypes-page', roles: ['Administrator', 'Overseer'] }, 'Pengguna': { page: 'users-page', roles: ['Administrator', 'Overseer'] }, 'Anggota': { page: 'members-page', roles: ['Administrator', 'Overseer', 'Clerk'] }, 'Jenis Iuran': { page: 'feetypes-page', roles: ['Administrator', 'Overseer']}, 'Kelas': { page: 'classes-page', roles: ['Administrator', 'Overseer'] }, }; if (isOwner) { return Object.entries(allNavItems).map(([title, item]) => ({ title: title, page: item.page })); } if (!role) return []; const authorizedNavs = Object.entries(allNavItems).filter(([, item]) => item.roles.includes(role)).map(([title, item]) => ({ title: title, page: item.page })); return authorizedNavs;}
function _authenticateUser(credentials) { let user = _authenticateUserSession(); if (user.isAuthenticated) { return user; } if (credentials && credentials.email && credentials.pin) { user = _authenticateWithPin(credentials.email, credentials.pin); if (user.isAuthenticated) { return user; } } return user; }
function _authenticateUserSession() { const email = Session.getActiveUser().getEmail(); if (!email) return { isAuthenticated: false }; const usersSheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.USERS); if (!usersSheet) { _initialSetup(); return { isAuthenticated: false, message: "System is not yet configured." }; } const usersData = getAllSheetData(usersSheet); const headers = usersData.shift(); const userRecord = usersData.find(row => row[0] && row[0].toString().trim().toLowerCase() === email.toLowerCase()); if (!userRecord) return { isAuthenticated: false, message: `Access denied for ${email}. User not found.` }; const user = _rowToObject(userRecord, headers); const now = new Date(); const startDate = new Date(user.startdate); const endDate = user.enddate ? new Date(user.enddate) : null; if (now < startDate) return { isAuthenticated: false, message: `Your access begins on ${startDate.toLocaleDateString()}.` }; if (endDate && now > endDate) return { isAuthenticated: false, message: "Your access period has expired." }; return { isAuthenticated: true, email: user.email, role: user.role, assignedClass: user.assignedclass, navLinks: getNavigation(user) }; }
function _authenticateWithPin(email, pin) { if (!email || !pin) return { isAuthenticated: false, message: "Email and PIN are required." }; const usersSheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.USERS); if (!usersSheet) return { isAuthenticated: false, message: "System is not configured." }; const usersData = getAllSheetData(usersSheet); const headers = usersData.shift(); const userRecord = usersData.find(row => row[0] && row[0].toString().trim().toLowerCase() === email.trim().toLowerCase()); if (!userRecord) return { isAuthenticated: false, message: `User with email ${email} not found.` }; const user = _rowToObject(userRecord, headers); if (!user.pin || user.pin.toString() !== pin.toString()) { Utilities.sleep(2000); return { isAuthenticated: false, message: "Invalid PIN." }; } const now = new Date(); const startDate = new Date(user.startdate); const endDate = user.enddate ? new Date(user.enddate) : null; if (now < startDate) return { isAuthenticated: false, message: `Your access begins on ${startDate.toLocaleDateString()}.` }; if (endDate && now > endDate) return { isAuthenticated: false, message: "Your access period has expired." }; return { isAuthenticated: true, email: user.email, role: user.role, assignedClass: user.assignedclass, navLinks: getNavigation(user) }; }
function logAction(userEmail, action, details = {}) { try { const logSheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.LOGS); if (!logSheet) return; logSheet.appendRow([new Date(), userEmail, action, JSON.stringify(details)]); } catch (e) { console.error("Failed to write log: " + e.message); } }
function validateRow(rowObject, sheetName, rowIndex) { let isValid = true; let warning = ''; switch (sheetName) { case CONFIG.SHEET_NAMES.USERS: if (!rowObject.email || !rowObject.role) { isValid = false; warning = 'User row is missing Email or Role.'; } break; case CONFIG.SHEET_NAMES.TRANSACTIONS: if (!rowObject.id) { isValid = false; warning = 'Transaction row is missing ID.'; } else if (rowObject.timestamp && isNaN(new Date(rowObject.timestamp).getTime())) { isValid = false; warning = 'Transaction row has an invalid Timestamp/Date.'; } break; case CONFIG.SHEET_NAMES.MEMBERS: if (!rowObject.memberid || !rowObject.membername || !rowObject.classname) { isValid = false; warning = 'Member row is missing MemberID, MemberName, or ClassName.'; } break; case CONFIG.SHEET_NAMES.FEETYPES: if (!rowObject.feeid || !rowObject.feename || !rowObject.amount || !rowObject.classname || !rowObject.frequency) { isValid = false; warning = 'FeeType row is missing required fields.';} break;} if (!isValid) { console.error(`SKIPPING INVALID ROW in '${sheetName}' (spreadsheet row #${rowIndex + 2}): ${warning} | Row Data: ${JSON.stringify(rowObject)}`); } return isValid; }
function _rowToObject(row, headers) { return headers.reduce((obj, header, i) => { if (header && typeof header === 'string' && header.trim() !== '') { const key = header.replace(/\s+/g, '').toLowerCase(); let value = row[i]; if (value instanceof Date) { if (!isNaN(value.getTime())) { value = value.toISOString(); } else { value = ""; } } obj[key] = value; } return obj; }, {}); }
function getAllSheetData(sheet) { if (!sheet || sheet.getLastRow() < 1) return []; const allData = sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getValues(); return allData.filter(row => row[0] !== '');}

// =================================================================
// DATA FETCHING & PROCESSING FUNCTIONS
// =================================================================

function getDashboardData(user, filters = {}) { const allTransactions = getTransactions(user, { ...filters, disablePagination: true }).data; let filtered = allTransactions; let totalCredit = 0, totalDebit = 0; filtered.forEach(t => { const nominal = parseFloat(t.nominal); const type = t.type; if (type === 'Credit') { totalCredit += nominal; } else if (type === 'Debit') { totalDebit += nominal; } }); const balance = totalDebit - totalCredit; return { balance: balance, transactionCount: filtered.length, latestTransactions: filtered.slice(0, 5) }; }
function getTransactions(user, filters = {}) { const { page = 1, searchTerm = '', startDate, endDate, disablePagination = false } = filters; const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONS); if (!sheet || sheet.getLastRow() < 2) return { data: [], totalRecords: 0 }; const data = getAllSheetData(sheet); const headers = data.shift(); let allTransactions = data.map((row, index) => _rowToObject(row, headers, index)).filter((rowObject, index) => validateRow(rowObject, CONFIG.SHEET_NAMES.TRANSACTIONS, index)); if (user.role === CONFIG.ROLES.CLERK) { allTransactions = allTransactions.filter(t => t.class === user.assignedClass); } if (searchTerm) { const lowerCaseSearch = searchTerm.toLowerCase(); allTransactions = allTransactions.filter(t => (t.transactionname || '').toLowerCase().includes(lowerCaseSearch) || (t.details || '').toLowerCase().includes(lowerCaseSearch) || (t.useremail || '').toLowerCase().includes(lowerCaseSearch) ); } if (startDate) { const start = new Date(startDate); start.setHours(0, 0, 0, 0); allTransactions = allTransactions.filter(t => new Date(t.timestamp) >= start); } if (endDate) { const end = new Date(endDate); end.setHours(23, 59, 59, 999); allTransactions = allTransactions.filter(t => new Date(t.timestamp) <= end); } allTransactions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)); if (disablePagination) return { data: allTransactions, totalRecords: allTransactions.length }; const totalRecords = allTransactions.length; const startIndex = (page - 1) * CONFIG.PAGE_SIZE; return { data: allTransactions.slice(startIndex, startIndex + CONFIG.PAGE_SIZE), totalRecords }; }
function getUsers(filters = {}) { const { page = 1, searchTerm = '' } = filters; const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.USERS); if (!sheet || sheet.getLastRow() < 2) { return { data: [], totalRecords: 0 }; } const data = getAllSheetData(sheet); const headers = data.shift(); let allUsers = data.map((row, index) => _rowToObject(row, headers, index)).filter((rowObject, index) => validateRow(rowObject, CONFIG.SHEET_NAMES.USERS, index)); if (searchTerm) { const lowerCaseSearch = searchTerm.toLowerCase(); allUsers = allUsers.filter(u => (u.email || '').toLowerCase().includes(lowerCaseSearch) || (u.role || '').toLowerCase().includes(lowerCaseSearch) || (u.personname || '').toLowerCase().includes(lowerCaseSearch) ); } const totalRecords = allUsers.length; const startIndex = (page - 1) * CONFIG.PAGE_SIZE; return { data: allUsers.slice(startIndex, startIndex + CONFIG.PAGE_SIZE), totalRecords }; }
function getMembers(user, filters = {}) { const { page = 1, searchTerm = '' } = filters; const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.MEMBERS); if (!sheet || sheet.getLastRow() < 2) { return { data: [], totalRecords: 0 }; } const data = getAllSheetData(sheet); const headers = data.shift(); let allMembers = data.map((row, index) => _rowToObject(row, headers, index)).filter((rowObject, index) => validateRow(rowObject, CONFIG.SHEET_NAMES.MEMBERS, index)); if (user.role === CONFIG.ROLES.CLERK) { allMembers = allMembers.filter(m => m.classname === user.assignedClass); } if (searchTerm) { const lowerCaseSearch = searchTerm.toLowerCase(); allMembers = allMembers.filter(m => (m.membername || '').toLowerCase().includes(lowerCaseSearch) || (m.classname || '').toLowerCase().includes(lowerCaseSearch) || (m.memberid || '').toLowerCase() === lowerCaseSearch ); } const totalRecords = allMembers.length; const startIndex = (page - 1) * CONFIG.PAGE_SIZE; return { data: allMembers.slice(startIndex, startIndex + CONFIG.PAGE_SIZE), totalRecords }; }
function getClasses() { const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.CLASSES); if (!sheet || sheet.getLastRow() < 2) return []; const classData = sheet.getRange("A2:A" + sheet.getLastRow()).getValues(); return [].concat.apply([], classData).filter(String); }
function getFeeTypes() { const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.FEETYPES); if (!sheet || sheet.getLastRow() < 2) return []; const data = getAllSheetData(sheet); const headers = data.shift(); return data.map(r => _rowToObject(r, headers));}
function getTransactionTypes() { const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONTYPES); if (!sheet || sheet.getLastRow() < 2) return []; const data = getAllSheetData(sheet); const headers = data.shift(); return data.map(r => _rowToObject(r, headers)); }

function getPaymentStatus(user, payload) {
  console.log(`[getPaymentStatus] Starting for class: ${payload.className}`);
  const { className } = payload;
  if (!className) throw new Error("Class name is required.");
  const ss = getSpreadsheet();
  const today = new Date();
  const currentMonthKey = today.toISOString().slice(0, 7);
  const memberSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.MEMBERS);
  if (!memberSheet || memberSheet.getLastRow() < 2) return { grid: [], feeHeaders: [] };
  const memberData = getAllSheetData(memberSheet);
  const memberHeaders = memberData.shift();
  let membersInClass = memberData.map((r, i) => _rowToObject(r, memberHeaders, i)).filter((obj, i) => validateRow(obj, CONFIG.SHEET_NAMES.MEMBERS, i));
  if (className !== 'All Classes') { membersInClass = membersInClass.filter(m => m.classname === className); }
  if (user.role === CONFIG.ROLES.CLERK) { membersInClass = membersInClass.filter(m => m.classname === user.assignedClass); }
  const feeTypeSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.FEETYPES);
  let allFeeTypes = [];
  if (feeTypeSheet && feeTypeSheet.getLastRow() > 1) { const feeTypeData = getAllSheetData(feeTypeSheet); const feeTypeHeaders = feeTypeData.shift(); allFeeTypes = feeTypeData.map(r => _rowToObject(r, feeTypeHeaders)); }
  const feeHeaders = allFeeTypes.filter(f => className === 'All Classes' || f.classname === className);
  const transSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONS);
  let allTransactions = [];
  if (transSheet && transSheet.getLastRow() > 1) { const transData = getAllSheetData(transSheet); const transHeaders = transData.shift(); allTransactions = transData.map(r => _rowToObject(r, transHeaders)); }
  const paymentsByMemberAndFee = allTransactions.reduce((acc, t) => { if (!t.memberid || !t.feeid) return acc; let key; if (t.paymentmonth) { const monthKey = new Date(t.paymentmonth).toISOString().slice(0, 7); key = `${t.memberid}_${t.feeid}_${monthKey}`; } else { key = `${t.memberid}_${t.feeid}`; } if (key) { if (!acc[key]) acc[key] = 0; acc[key] += parseFloat(t.nominal || 0); } return acc; }, {});
  const paymentGrid = membersInClass.map(member => {
    const memberFeeTypes = allFeeTypes.filter(f => f.classname === member.classname);
    const statuses = memberFeeTypes.map(fee => {
      let feeStatus = [];
      const requiredAmount = parseFloat(fee.amount || 0);
      const feeStartDate = fee.startdate ? new Date(fee.startdate) : new Date('1970-01-01');
      const feeEndDate = (fee.enddate && fee.enddate !== '') ? new Date(fee.enddate) : new Date('2999-12-31');
      const memberJoinDate = new Date(member.joindate);
      if (fee.frequency === 'Bulanan') {
        if (member.joindate) {
          let effectiveStartDate = (memberJoinDate > feeStartDate) ? memberJoinDate : feeStartDate;
          let loopDate = new Date(effectiveStartDate);
          loopDate.setDate(1);
          let safetyBreak = 0;
          while (loopDate <= feeEndDate && safetyBreak < 60) {
            const monthKey = loopDate.toISOString().slice(0, 7);
            const totalPaid = paymentsByMemberAndFee[`${member.memberid}_${fee.feeid}_${monthKey}`] || 0;
            const balance = requiredAmount - totalPaid;
            feeStatus.push({ month: monthKey, isPaid: balance <= 0, amountPaid: totalPaid, amountDue: requiredAmount, balance: balance });
            loopDate.setMonth(loopDate.getMonth() + 1);
            safetyBreak++;
          }
        }
      } else {
        if (today >= feeStartDate && today <= feeEndDate) {
            const totalPaid = paymentsByMemberAndFee[`${member.memberid}_${fee.feeid}`] || 0;
            const balance = requiredAmount - totalPaid;
            feeStatus.push({ isPaid: balance <= 0, amountPaid: totalPaid, amountDue: requiredAmount, balance: balance });
        }
      }
      return { feeId: fee.feeid, statuses: feeStatus.reverse() };
    });
    let overallStatus = "Tidak Ada Iuran";
    const allDues = statuses.flatMap(s => s.statuses);
    if (allDues.length > 0) {
      const pastAndCurrentDues = allDues.filter(due => !due.month || due.month <= currentMonthKey);
      const unpaidPastAndCurrent = pastAndCurrentDues.filter(due => !due.isPaid);
      if (unpaidPastAndCurrent.length > 0) {
        const totalPaidForMember = Object.keys(paymentsByMemberAndFee).filter(key => key.startsWith(member.memberid + '_')).reduce((sum, key) => sum + paymentsByMemberAndFee[key], 0);
        overallStatus = totalPaidForMember > 0 ? "Belum Lunas Sebagian" : "Belum Bayar";
      } else {
        const monthlyFeeStatuses = statuses.filter(s => allFeeTypes.find(f => f.feeid === s.feeId).frequency === 'Bulanan');
        if (monthlyFeeStatuses.length === 0) {
          overallStatus = "Lunas";
        } else {
          const lastPaidPerFee = monthlyFeeStatuses.map(feeStatus => {
            const chronological = [...feeStatus.statuses].reverse();
            let lastPaidMonth = null;
            for (const monthStatus of chronological) {
              if (monthStatus.isPaid) { lastPaidMonth = monthStatus.month; } else { break; }
            }
            return lastPaidMonth;
          }).filter(m => m !== null);
          if (lastPaidPerFee.length === 0) {
            overallStatus = "Lunas";
          } else {
            const paidUpToMonth = lastPaidPerFee.sort()[0];
            if (paidUpToMonth > currentMonthKey) {
              const date = new Date(paidUpToMonth + '-02');
              const monthName = date.toLocaleString('id-ID', { month: 'short' });
              const year = date.getFullYear().toString().slice(-2);
              overallStatus = `Lunas s.d. ${monthName} '${year}`;
            } else {
              overallStatus = "Lunas";
            }
          }
        }
      }
    }
    return { memberId: member.memberid, memberName: member.membername, className: member.classname, parentName: member.parentname, statuses, overallStatus };
  });
  return { grid: paymentGrid, feeHeaders };
}

// --- DATA MODIFICATION & SETUP FUNCTIONS ---
function _initialSetup() { const ss = getSpreadsheet(); const requiredSheets = [ { name: CONFIG.SHEET_NAMES.USERS, headers: ['Email', 'Role', 'AssignedClass', 'StartDate', 'EndDate', 'PersonName', 'Address', 'PhoneNumber', 'PIN'] }, { name: CONFIG.SHEET_NAMES.TRANSACTIONS, headers: ['ID', 'Timestamp', 'TransactionName', 'Type', 'Nominal', 'Details', 'Class', 'UserEmail', 'DateCreated', 'DateUpdated', 'AttachmentURL', 'MemberID', 'PaymentMonth', 'FeeID'] }, { name: CONFIG.SHEET_NAMES.CLASSES, headers: ['ClassName'] }, { name: CONFIG.SHEET_NAMES.MEMBERS, headers: ['MemberID', 'MemberName', 'ClassName', 'JoinDate', 'ParentName', 'PhoneNumber', 'Address'] }, { name: CONFIG.SHEET_NAMES.LOGS, headers: ['Timestamp', 'UserEmail', 'Action', 'Details'] }, { name: CONFIG.SHEET_NAMES.FEETYPES, headers: ['FeeID', 'FeeName', 'Amount', 'ClassName', 'Frequency', 'StartDate', 'EndDate']}, { name: CONFIG.SHEET_NAMES.TRANSACTIONTYPES, headers: ['TransactionName', 'Type'] } ]; requiredSheets.forEach(sheetInfo => { let sheet = ss.getSheetByName(sheetInfo.name); if (!sheet) { sheet = ss.insertSheet(sheetInfo.name); sheet.getRange(1, 1, 1, sheetInfo.headers.length).setValues([sheetInfo.headers]).setFontWeight("bold").setBackground("#e0e0e0"); } else if (sheet.getLastColumn() === 0) { sheet.getRange(1, 1, 1, sheetInfo.headers.length).setValues([sheetInfo.headers]).setFontWeight("bold").setBackground("#e0e0e0"); } if (sheetInfo.name === CONFIG.SHEET_NAMES.USERS && sheet.getLastRow() < 2) { sheet.appendRow([Session.getActiveUser().getEmail(), CONFIG.ROLES.ADMIN, '', new Date(), '', 'Default Admin', 'N/A', 'N/A', '']); } if (sheetInfo.name === CONFIG.SHEET_NAMES.TRANSACTIONTYPES && sheet.getLastRow() < 2) { const initialTypes = [["Sumbangan Sukarela", "Debit"], ["Uang Pendaftaran", "Debit"], ["Pembelian ATK", "Credit"], ["Biaya Acara", "Credit"], ["Perbaikan Fasilitas", "Credit"], ["Gaji Staf", "Credit"]]; sheet.getRange(2, 1, initialTypes.length, 2).setValues(initialTypes); } }); SpreadsheetApp.flush(); }
function saveUser(payload) { const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.USERS); const headers = getAllSheetData(sheet).shift(); const data = getAllSheetData(sheet); if (payload.Role === CONFIG.ROLES.CLERK && payload.AssignedClass) { const existingClerk = data.find(row => { const user = _rowToObject(row, headers); return user.role === CONFIG.ROLES.CLERK && user.assignedclass === payload.AssignedClass && user.email !== payload.Email; }); if (existingClerk) throw new Error(`Class '${payload.AssignedClass}' already has a clerk: ${existingClerk[0]}.`); } const rowIndex = data.findIndex(row => row[0] === payload.Email); const newRowData = { Email: payload.Email, Role: payload.Role, AssignedClass: payload.AssignedClass || '', StartDate: new Date(payload.StartDate), EndDate: payload.EndDate ? new Date(payload.EndDate) : '', PersonName: payload.PersonName || '', Address: payload.Address || '', PhoneNumber: payload.PhoneNumber || '', PIN: payload.PIN || '' }; const finalRow = headers.map(h => newRowData[h.replace(/\s+/g, '').toLowerCase()]); if (rowIndex > -1) { sheet.getRange(rowIndex + 2, 1, 1, finalRow.length).setValues([finalRow]); return `User ${payload.Email} updated.`; } else { sheet.appendRow(finalRow); return `User ${payload.Email} added.`; } }
function saveClass(payload) { const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.CLASSES); sheet.appendRow([payload.ClassName]); return `Class '${payload.ClassName}' added.`;}
function saveFeeType(payload) { console.log('[saveFeeType] Received payload:', JSON.stringify(payload)); const { FeeID, FeeName, Amount, ClassNames, Frequency, StartDate, EndDate } = payload; if (!FeeName || !Amount || !ClassNames || ClassNames.length === 0 || !Frequency) throw new Error("All fields are required."); const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.FEETYPES); if (FeeID && FeeID.trim() !== '') { const dataWithHeaders = getAllSheetData(sheet); dataWithHeaders.shift(); const data = dataWithHeaders; const rowIndex = data.findIndex(r => r[0] === FeeID); if (rowIndex === -1) throw new Error("Fee ID not found"); sheet.getRange(rowIndex + 2, 1, 1, 7).setValues([[FeeID, FeeName, Amount, ClassNames[0], Frequency, StartDate ? new Date(StartDate) : '', EndDate ? new Date(EndDate) : '']]); return `Fee '${FeeName}' updated.`; } else { ClassNames.forEach(className => { const newId = `FEE-${new Date().getTime()}-${Math.random().toString(36).substr(2, 5)}`; sheet.appendRow([newId, FeeName, Amount, className, Frequency, StartDate ? new Date(StartDate) : '', EndDate ? new Date(EndDate) : '']); }); return `Fee '${FeeName}' added for ${ClassNames.length} class(es).`; } }
function deleteFeeType(feeId) { console.log(`[deleteFeeType] Attempting to delete FeeID: ${feeId}`); const ss = getSpreadsheet(); const transSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONS); if (transSheet && [].concat.apply([], transSheet.getRange("N:N").getValues()).includes(feeId)) { throw new Error("Cannot delete fee type. It is associated with existing transactions."); } const sheet = ss.getSheetByName(CONFIG.SHEET_NAMES.FEETYPES); const data = getAllSheetData(sheet); const rowIndex = data.findIndex(r => r[0] === feeId); if (rowIndex > 0) { sheet.deleteRow(rowIndex + 1); return "Fee type deleted."; } else { throw new Error("Fee type not found."); } }
function saveMember(payload) { console.log(`[saveMember] Start. Payload: ${JSON.stringify(payload)}`); const { MemberID, MemberName, ClassName, JoinDate, ParentName, PhoneNumber, Address } = payload; if (!MemberName || !ClassName || !JoinDate) throw new Error("Name, Class, and Join Date are required."); const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.MEMBERS); const data = getAllSheetData(sheet); const headers = data.shift(); const rowData = { memberid: MemberID, membername: MemberName, classname: ClassName, joindate: new Date(JoinDate), parentname: ParentName, phonenumber: PhoneNumber, address: Address }; if (MemberID && MemberID.trim() !== '') { console.log(`[saveMember] Entering UPDATE mode for ID: ${MemberID}`); const rowIndex = data.findIndex(row => row[0] === MemberID); console.log(`[saveMember] Found index: ${rowIndex}`); if (rowIndex === -1) { throw new Error("Member ID not found for update."); } sheet.getRange(rowIndex + 2, 1, 1, headers.length).setValues([headers.map(h => rowData[h.replace(/\s+/g, '').toLowerCase()])]); return `Member ${MemberName} updated.`; } else { console.log(`[saveMember] Entering ADD mode for: ${MemberName}`); rowData.memberid = `MEM-${new Date().getTime()}`; sheet.appendRow(headers.map(h => rowData[h.replace(/\s+/g, '').toLowerCase()])); return `Member ${MemberName} added.`; } }
function recordPayment(user, payload) { const lock = LockService.getScriptLock(); lock.waitLock(15000); try { const { memberId, feeId, month, amount } = payload; if (!memberId || !feeId || !amount || amount <= 0) throw new Error("Incomplete or invalid payment information."); const ss = getSpreadsheet(); const feeTypesSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.FEETYPES); if (!feeTypesSheet) throw new Error("Fee Types sheet not found."); const feeTypes = getAllSheetData(feeTypesSheet); const feeHeaders = feeTypes.shift(); const feeInfo = _rowToObject(feeTypes.find(f => f[0] === feeId), feeHeaders); if (!feeInfo) throw new Error("Fee Type not found."); const membersSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.MEMBERS); if (!membersSheet) throw new Error("Members sheet not found."); const members = getAllSheetData(membersSheet); const memberHeaders = members.shift(); const memberInfo = _rowToObject(members.find(m => m[0] === memberId), memberHeaders); if (!memberInfo) throw new Error("Member not found."); const transSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONS); const headers = getAllSheetData(transSheet).shift(); const today = new Date(); const details = month ? `${feeInfo.feename}: ${memberInfo.membername} (${month})` : `${feeInfo.feename}: ${memberInfo.membername}`; const transTypesSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONTYPES); let transType = 'Debit'; if (transTypesSheet) { const transTypes = getAllSheetData(transTypesSheet); const typeInfo = transTypes.find(t => t[0] === feeInfo.feename); if (typeInfo) transType = typeInfo[1]; } const newRowData = { id: `TXN-FEE-${new Date().getTime()}-${Math.random()}`, timestamp: today, transactionname: feeInfo.feename, type: transType, nominal: amount, details: details, class: memberInfo.classname, useremail: user.email, datecreated: today, dateupdated: today, attachmenturl: '', memberid: memberId, paymentmonth: month ? new Date(month + '-01') : '', feeid: feeId }; transSheet.appendRow(headers.map(h => newRowData[h.replace(/\s+/g, '').toLowerCase()] ?? '')); return `Successfully recorded payment of ${amount} for ${feeInfo.feename}.`; } finally { lock.releaseLock(); } }
function saveTransaction(payload, user) { const lock = LockService.getScriptLock(); lock.waitLock(15000); try { const { id, Timestamp, TransactionName, Nominal, Details, Class, AttachmentURL } = payload; if (!Timestamp || !TransactionName || !Nominal || !Class) throw new Error("Date, Name, Nominal, and Class are required."); const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONS); const headers = getAllSheetData(sheet).shift(); const className = user.role === CONFIG.ROLES.CLERK ? user.assignedClass : Class; const transTypesSheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONTYPES); let transType = 'Credit'; if (transTypesSheet) { const transTypes = getAllSheetData(transTypesSheet); const typeInfo = transTypes.find(t => t[0] === TransactionName); if (typeInfo) transType = typeInfo[1]; } const rowData = { id: id, timestamp: new Date(Timestamp), transactionname: TransactionName, type: transType, nominal: Nominal, details: Details, class: className, useremail: user.email, dateupdated: new Date(), attachmenturl: AttachmentURL || '' }; if (id && id.trim() !== '') { const data = getAllSheetData(sheet); data.shift(); const rowIndex = data.findIndex(row => row[0] === id); if (rowIndex === -1) throw new Error("Transaction ID not found."); const existingTx = _rowToObject(data[rowIndex], headers); if (user.role === CONFIG.ROLES.CLERK && existingTx.useremail !== user.email) throw new Error("Clerks can only edit their own transactions."); rowData.datecreated = new Date(existingTx.datecreated); rowData.memberid = existingTx.memberid; rowData.paymentmonth = existingTx.paymentmonth ? new Date(existingTx.paymentmonth) : ""; rowData.feeid = existingTx.feeid; sheet.getRange(rowIndex + 2, 1, 1, headers.length).setValues([headers.map(h => rowData[h.replace(/\s+/g, '').toLowerCase()])]); return `Transaction ${id} updated.`; } else { rowData.id = `TXN-GEN-${new Date().getTime()}`; rowData.datecreated = new Date(); sheet.appendRow(headers.map(h => rowData[h.replace(/\s+/g, '').toLowerCase()] ?? '')); return `Transaction '${TransactionName}' added.`; } } finally { lock.releaseLock(); } }
function saveTransactionType(payload) { const { TransactionName, Type } = payload; if (!TransactionName || !Type) throw new Error("Transaction Name and Type are required."); const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONTYPES); const data = sheet.getRange("A:A").getValues().flat(); if (data.includes(TransactionName)) { const rowIndex = data.findIndex(n => n === TransactionName); sheet.getRange(rowIndex + 1, 2).setValue(Type); return `Transaction Type '${TransactionName}' updated.`; } else { sheet.appendRow([TransactionName, Type]); return `Transaction Type '${TransactionName}' added.`; } }
function deleteTransactionType(name) { const ss = getSpreadsheet(); const transSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONS); if (transSheet && [].concat.apply([], transSheet.getRange("C:C").getValues()).includes(name)) { throw new Error(`Cannot delete '${name}'. It is used in existing transactions.`); } const sheet = ss.getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONTYPES); const data = getAllSheetData(sheet); const rowIndex = data.findIndex(row => row[0] === name); if (rowIndex > -1) { sheet.deleteRow(rowIndex + 1); return `Transaction Type '${name}' deleted.`; } else { throw new Error("Transaction Type not found."); } }
function deleteUser(email) { const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.USERS); const data = getAllSheetData(sheet); data.shift(); const rowIndex = data.findIndex(row => row[0] === email); if (email === Session.getActiveUser().getEmail()) throw new Error("Administrator cannot delete their own account."); if (rowIndex > -1) { sheet.deleteRow(rowIndex + 2); return `User ${email} deleted.`; } else { throw new Error(`User ${email} not found.`); } }
function deleteClass(className) { const ss = getSpreadsheet(); const feeSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.FEETYPES); if (feeSheet && [].concat.apply([], feeSheet.getRange("D:D").getValues()).includes(className)) throw new Error(`Cannot delete '${className}'. It is used by a Fee Type.`); const usersSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.USERS); if (usersSheet && [].concat.apply([], usersSheet.getRange("C:C").getValues()).includes(className)) throw new Error(`Cannot delete '${className}'. It is assigned to a clerk.`); const classSheet = ss.getSheetByName(CONFIG.SHEET_NAMES.CLASSES); const classData = getAllSheetData(classSheet); const rowIndex = classData.findIndex(row => row[0] === className); if (rowIndex > -1) { classSheet.deleteRow(rowIndex + 2); return `Class '${className}' deleted.`; } else { throw new Error(`User '${className}' not found.`); } }
function deleteTransaction(id, user) { const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.TRANSACTIONS); const data = getAllSheetData(sheet); const headers = data.shift(); const rowIndex = data.findIndex(row => row[0] === id); if (rowIndex === -1) throw new Error("Transaction not found."); const tx = _rowToObject(data[rowIndex], headers); if (user.role === CONFIG.ROLES.CLERK && tx.useremail !== user.email) throw new Error("Clerks can only edit their own transactions."); sheet.deleteRow(rowIndex + 2); return `Transaction ${id} deleted.`; }
function deleteMember(memberId) { if (!memberId) throw new Error("Member ID is required."); const sheet = getSpreadsheet().getSheetByName(CONFIG.SHEET_NAMES.MEMBERS); const data = getAllSheetData(sheet); data.shift(); const rowIndex = data.findIndex(row => row[0] === memberId); if (rowIndex > -1) { sheet.deleteRow(rowIndex + 2); return `Member deleted successfully.`; } else { throw new Error(`Member with ID ${memberId} not found.`); } }