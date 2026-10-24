const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

const projectRoot = __dirname
const workspaceRoot = path.resolve(projectRoot, '../..')

const config = getDefaultConfig(projectRoot)

config.watchFolders = [workspaceRoot]
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
]

const previousResolve = config.resolver.resolveRequest
const firebaseRoot = path.dirname(require.resolve('firebase/package.json', { paths: [projectRoot] }))
const firebaseAuthRn = path.join(path.dirname(firebaseRoot), '@firebase/auth/dist/rn/index.js')

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // The browser entry of firebase/auth does not include React Native persistence.
  if (moduleName === 'firebase/auth') {
    return { type: 'sourceFile', filePath: firebaseAuthRn }
  }
  if (previousResolve) return previousResolve(context, moduleName, platform)
  return context.resolveRequest(context, moduleName, platform)
}

module.exports = config
