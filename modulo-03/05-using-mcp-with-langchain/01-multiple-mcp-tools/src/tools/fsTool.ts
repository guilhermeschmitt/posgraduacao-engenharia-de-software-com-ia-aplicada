export const getFSTool = () => {
    return {
        filesystem: {
            transport: 'stdio' as const,
            command: 'npx',
            // Runs the version pinned in package.json (node_modules/.bin); --no never downloads another one.
            args: ['--no', 'mcp-server-filesystem', `${process.cwd()}/data`],
        },
    }
}
