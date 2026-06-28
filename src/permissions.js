function isOwner(config, userId) {
  return Boolean(userId && userId === config.ownerId);
}

function memberHasRole(member, roleId) {
  if (!member || !roleId) return false;
  return member.roles.cache.has(roleId);
}

function memberHasAnyRole(member, roleIds) {
  if (!member || !Array.isArray(roleIds)) return false;
  return roleIds.some((roleId) => member.roles.cache.has(roleId));
}

function canUseBot(config, member) {
  if (!member) return false;
  if (isOwner(config, member.id)) return true;
  return memberHasAnyRole(member, config.botCommandRoleIds);
}

function canManageAssignableRole(config, member, roleId) {
  if (!member || !roleId) return false;
  if (isOwner(config, member.id)) return true;
  if (!memberHasRole(member, config.roleManagerRoleId)) return false;
  return config.assignableRoleIds.includes(roleId);
}

module.exports = {
  isOwner,
  memberHasRole,
  memberHasAnyRole,
  canUseBot,
  canManageAssignableRole
};
