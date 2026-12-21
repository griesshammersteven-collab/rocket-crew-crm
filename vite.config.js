// Auf GitHub Pages liegt die App unter /rocket-crew-crm/, lokal unter /.
export default ({ command }) => ({ base: command === 'build' ? '/rocket-crew-crm/' : '/' });
