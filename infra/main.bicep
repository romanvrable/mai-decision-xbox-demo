@description('Azure region supporting Microsoft-Decision-1.1 in Microsoft Foundry (Sweden Central recommended).')
param location string = 'swedencentral'

@minLength(3)
@maxLength(18)
@description('Short prefix used together with a unique resource-group hash to name Azure resources.')
param namePrefix string = 'mai-decision'

@allowed([
  'DataZoneStandard'
  'GlobalStandard'
])
@description('Deployment SKU for Microsoft-Decision-1.1 (and GPT-6.1 Sol when enabled).')
param decisionSku string = 'DataZoneStandard'

@minValue(1)
@maxValue(2160)
@description('Capacity units for the Microsoft-Decision-1.1 deployment.')
param decisionCapacity int = 100

@description('Also deploy GPT-6.1 Sol (gpt-6.1-sol) for live head-to-head latency and cost racing. Disable if your subscription does not have GPT-6.1 Sol quota.')
param deployComparisonModel bool = true

@minValue(1)
@maxValue(1000)
@description('Capacity units for the optional GPT-6.1 Sol comparison deployment.')
param solCapacity int = 50

@secure()
@description('Optional Presenter PIN required to call live paid Foundry endpoints (/api/inspect and /api/race/stream). Replay 605 remains public at $0 cost. Leave empty to allow open access.')
param presenterPin string = ''

@description('Cumulative in-app token budget guard ceiling in USD (0 to 25).')
param budgetLimitUsd string = '5'

@description('Public container image hosting the Node.js 22 web & SSE demo server.')
param containerImage string = 'ghcr.io/romanvrable/mai-decision-xbox-demo:latest'

var suffix = substring(uniqueString(resourceGroup().id, namePrefix), 0, 8)
var cleanPrefix = toLower(replace(namePrefix, '_', '-'))
var foundryName = take('${cleanPrefix}-aif-${suffix}', 32)
var containerEnvName = take('${cleanPrefix}-cae-${suffix}', 32)
var containerAppName = take('${cleanPrefix}-app-${suffix}', 32)
var decisionDeploymentName = 'decision-1-1-demo'
var solDeploymentName = 'sol-decision-demo'
var cognitiveServicesUserRoleId = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  'a97b65f3-24c7-4388-baec-2e87135dc908'
)

resource foundry 'Microsoft.CognitiveServices/accounts@2024-10-01' = {
  name: foundryName
  location: location
  kind: 'AIServices'
  sku: {
    name: 'S0'
  }
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    customSubDomainName: foundryName
    publicNetworkAccess: 'Enabled'
    disableLocalAuth: true
  }
}

resource decisionDeployment 'Microsoft.CognitiveServices/accounts/deployments@2024-10-01' = {
  parent: foundry
  name: decisionDeploymentName
  sku: {
    name: decisionSku
    capacity: decisionCapacity
  }
  properties: {
    model: {
      format: 'Microsoft'
      name: 'Microsoft-Decision-1.1'
      version: '1'
    }
  }
}

resource solDeployment 'Microsoft.CognitiveServices/accounts/deployments@2024-10-01' = if (deployComparisonModel) {
  parent: foundry
  name: solDeploymentName
  dependsOn: [
    decisionDeployment
  ]
  sku: {
    name: decisionSku
    capacity: solCapacity
  }
  properties: {
    model: {
      format: 'OpenAI'
      name: 'gpt-6.1-sol'
      version: '2026-09-29'
    }
  }
}

resource containerAppEnv 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: containerEnvName
  location: location
  properties: {}
}

var baseEnv = [
  {
    name: 'AZURE_ENDPOINT'
    value: foundry.properties.endpoint
  }
  {
    name: 'DECISION_DEPLOYMENT'
    value: decisionDeploymentName
  }
  {
    name: 'SOL_DEPLOYMENT'
    value: deployComparisonModel ? solDeploymentName : ''
  }
  {
    name: 'DEMO_BUDGET_USD'
    value: budgetLimitUsd
  }
]

var pinEnv = empty(presenterPin)
  ? []
  : [
      {
        name: 'DEMO_ACCESS_CODE'
        secretRef: 'demo-pin'
      }
    ]

resource containerApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: containerAppName
  location: location
  identity: {
    type: 'SystemAssigned'
  }
  dependsOn: [
    decisionDeployment
  ]
  properties: {
    managedEnvironmentId: containerAppEnv.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 8768
        transport: 'auto'
        allowInsecure: false
      }
      secrets: empty(presenterPin)
        ? []
        : [
            {
              name: 'demo-pin'
              value: presenterPin
            }
          ]
    }
    template: {
      containers: [
        {
          name: 'xbox-decision-demo'
          image: containerImage
          resources: {
            cpu: json('0.5')
            memory: '1.0Gi'
          }
          env: concat(baseEnv, pinEnv)
        }
      ]
      scale: {
        minReplicas: 1
        maxReplicas: 2
      }
    }
  }
}

resource foundryRbac 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(foundry.id, containerApp.id, 'a97b65f3-24c7-4388-baec-2e87135dc908')
  scope: foundry
  properties: {
    roleDefinitionId: cognitiveServicesUserRoleId
    principalId: containerApp.identity.principalId
    principalType: 'ServicePrincipal'
  }
}

@description('Public HTTPS URL of the deployed Microsoft Ignite 2026 Xbox Decision 1.1 demo.')
output demoUrl string = 'https://${containerApp.properties.configuration.ingress.fqdn}'

@description('Microsoft Foundry endpoint provisioned for the demo.')
output foundryEndpoint string = foundry.properties.endpoint

@description('Deployed Azure Container App resource name.')
output containerAppResourceName string = containerApp.name
