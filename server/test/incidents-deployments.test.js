import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import app from '../src/app.js';
import Deployment, { DEPLOYMENT_STATUSES } from '../src/models/Deployment.js';
import Incident, { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../src/models/Incident.js';
import User from '../src/models/User.js';
import generateToken from '../src/utils/generateToken.js';

const userId = '507f1f77bcf86cd799439011';
const incidentId = '507f1f77bcf86cd799439012';
const deploymentId = '507f1f77bcf86cd799439013';

const withServer = async (run) => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  try {
    const address = server.address();
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
};

const withAuthenticatedUser = async (run) => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  process.env.JWT_SECRET = 'test-secret';
  User.findById = () => ({
    select: async () => ({ _id: userId })
  });

  try {
    await withServer((baseUrl) => run(baseUrl, generateToken(userId)));
  } finally {
    User.findById = originalFindById;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
};

const postJson = (url, token, body) => fetch(url, {
  method: 'POST',
  headers: {
    authorization: `Bearer ${token}`,
    'content-type': 'application/json'
  },
  body: JSON.stringify(body)
});

test('Incident and Deployment schemas enforce references, statuses, and timestamps', async () => {
  const incident = new Incident({
    title: 'API outage',
    affectedService: 'api',
    reportedBy: userId,
    severity: 'urgent'
  });
  const deployment = new Deployment({
    service: 'api',
    version: '1.2.3',
    environment: 'production',
    deployedBy: userId,
    status: 'complete'
  });

  await assert.rejects(
    incident.validate(),
    (error) => error.name === 'ValidationError' && Boolean(error.errors.severity)
  );
  await assert.rejects(
    deployment.validate(),
    (error) => error.name === 'ValidationError' && Boolean(error.errors.status)
  );
  assert.equal(Incident.schema.path('reportedBy').options.ref, 'User');
  assert.equal(Incident.schema.path('assignedTo').options.ref, 'User');
  assert.equal(Deployment.schema.path('deployedBy').options.ref, 'User');
  assert.equal(Deployment.schema.path('incident').options.ref, 'Incident');
  assert.equal(Incident.schema.options.timestamps, true);
  assert.equal(Deployment.schema.options.timestamps, true);
  assert.deepEqual(INCIDENT_SEVERITIES, ['low', 'medium', 'high', 'critical']);
  assert.deepEqual(INCIDENT_STATUSES, ['open', 'investigating', 'resolved', 'closed']);
  assert.deepEqual(DEPLOYMENT_STATUSES, [
    'planned',
    'in-progress',
    'succeeded',
    'failed',
    'rolled-back'
  ]);
});

test('incident and deployment routes reject unauthenticated requests', async () => {
  await withServer(async (baseUrl) => {
    const [incidents, deployments] = await Promise.all([
      fetch(`${baseUrl}/api/incidents`),
      fetch(`${baseUrl}/api/deployments`)
    ]);

    assert.equal(incidents.status, 401);
    assert.equal(deployments.status, 401);
  });
});

test('incident endpoints filter, create, update status, and delete linked records', async () => {
  const originalMethods = {
    incidentFind: Incident.find,
    incidentCreate: Incident.create,
    incidentUpdate: Incident.findByIdAndUpdate,
    incidentDelete: Incident.findByIdAndDelete,
    deploymentUpdateMany: Deployment.updateMany
  };
  let findFilters;
  let createdIncident;
  let statusUpdate;
  let unlinked;

  Incident.find = async (filters) => {
    findFilters = filters;
    return [{ _id: incidentId, title: 'API outage' }];
  };
  Incident.create = async (data) => {
    createdIncident = data;
    return { _id: incidentId, ...data };
  };
  Incident.findByIdAndUpdate = async (id, updates, options) => {
    statusUpdate = { id, updates, options };
    return { _id: id, status: updates.status };
  };
  Deployment.updateMany = async (filter, update) => {
    unlinked = { filter, update };
  };
  Incident.findByIdAndDelete = async () => ({ _id: incidentId });

  try {
    await withAuthenticatedUser(async (baseUrl, token) => {
      const headers = { authorization: `Bearer ${token}` };
      const list = await fetch(
        `${baseUrl}/api/incidents?status=open&severity=high&service=api`,
        { headers }
      );
      assert.equal(list.status, 200);
      assert.deepEqual(findFilters, {
        status: 'open',
        severity: 'high',
        affectedService: 'api'
      });

      const created = await postJson(`${baseUrl}/api/incidents`, token, {
        title: ' API outage ',
        affectedService: ' api ',
        reportedBy: '507f1f77bcf86cd799439099'
      });
      assert.equal(created.status, 201);
      assert.equal(createdIncident.title, 'API outage');
      assert.equal(createdIncident.affectedService, 'api');
      assert.equal(createdIncident.reportedBy, userId);

      const updated = await fetch(`${baseUrl}/api/incidents/${incidentId}/status`, {
        method: 'PATCH',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'resolved' })
      });
      assert.equal(updated.status, 200);
      assert.deepEqual(statusUpdate.updates, { status: 'resolved' });
      assert.equal(statusUpdate.options.runValidators, true);

      const deleted = await fetch(`${baseUrl}/api/incidents/${incidentId}`, {
        method: 'DELETE',
        headers
      });
      assert.equal(deleted.status, 200);
      assert.deepEqual(unlinked, {
        filter: { incident: incidentId },
        update: { $set: { incident: null } }
      });
    });
  } finally {
    Incident.find = originalMethods.incidentFind;
    Incident.create = originalMethods.incidentCreate;
    Incident.findByIdAndUpdate = originalMethods.incidentUpdate;
    Incident.findByIdAndDelete = originalMethods.incidentDelete;
    Deployment.updateMany = originalMethods.deploymentUpdateMany;
  }
});

test('deployment endpoints filter, create, and update status', async () => {
  const originalMethods = {
    find: Deployment.find,
    create: Deployment.create,
    update: Deployment.findByIdAndUpdate
  };
  let findFilters;
  let createdDeployment;
  let statusUpdate;

  Deployment.find = async (filters) => {
    findFilters = filters;
    return [{ _id: deploymentId, service: 'api' }];
  };
  Deployment.create = async (data) => {
    createdDeployment = data;
    return { _id: deploymentId, ...data };
  };
  Deployment.findByIdAndUpdate = async (id, updates, options) => {
    statusUpdate = { id, updates, options };
    return { _id: id, status: updates.status };
  };

  try {
    await withAuthenticatedUser(async (baseUrl, token) => {
      const headers = { authorization: `Bearer ${token}` };
      const list = await fetch(
        `${baseUrl}/api/deployments?status=failed&environment=production&service=api`,
        { headers }
      );
      assert.equal(list.status, 200);
      assert.deepEqual(findFilters, {
        status: 'failed',
        environment: 'production',
        service: 'api'
      });

      const created = await postJson(`${baseUrl}/api/deployments`, token, {
        service: 'api',
        version: '1.2.3',
        environment: 'production',
        deployedBy: '507f1f77bcf86cd799439099',
        incident: incidentId
      });
      assert.equal(created.status, 201);
      assert.equal(createdDeployment.deployedBy, userId);
      assert.equal(createdDeployment.incident, incidentId);

      const updated = await fetch(`${baseUrl}/api/deployments/${deploymentId}/status`, {
        method: 'PATCH',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'succeeded' })
      });
      assert.equal(updated.status, 200);
      assert.deepEqual(statusUpdate.updates, { status: 'succeeded' });
      assert.equal(statusUpdate.options.runValidators, true);
    });
  } finally {
    Deployment.find = originalMethods.find;
    Deployment.create = originalMethods.create;
    Deployment.findByIdAndUpdate = originalMethods.update;
  }
});
