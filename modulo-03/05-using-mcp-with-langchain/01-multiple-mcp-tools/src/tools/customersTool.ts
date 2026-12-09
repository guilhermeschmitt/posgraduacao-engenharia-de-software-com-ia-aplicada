export const getCustomersTool = () => {
    const serviceToken = process.env.SERVICE_TOKEN;
    if (!serviceToken) {
        throw new Error('SERVICE_TOKEN environment variable is required for customers-mcp tool');
    }

    return {
        'customers-mcp': {
            transport: 'stdio' as const,
            command: 'npx',
            // Runs the version pinned in package.json (node_modules/.bin); --no never downloads another one.
            // "args": ["-y", "--registry", "http://localhost:4873", "@erickwendel/ew-customers-mcp@latest"],
            args: ['--no', 'ew-customers-mcp'],
            env: {
                SERVICE_TOKEN: process.env.SERVICE_TOKEN as string,
            }
        },
    }
}
